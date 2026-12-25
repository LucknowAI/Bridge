import { describe, expect, it, vi } from "vitest";
import { boundedList, boundedText, emailAddress, LIMITS, ValidationError, type ValidationErrors } from "@/src/domain/shared/validation";
import { fieldChoice, OTHER_FIELD } from "@/src/domain/participant/profile-questions";
import { validateProfile, type ParticipantProfileInput } from "@/src/domain/participant/participant.entity";
import { Intent } from "@/src/domain/participant/intent";
import { createEvent, setEventStatus, updateEvent, type EventForm } from "@/src/application/use-cases/manage-event";
import { searchParticipants } from "@/src/application/use-cases/search-participants";
import type { EventRecord, EventRepository } from "@/src/application/ports/event-repository";
import type { MatchingPipeline } from "@/src/domain/matching/pipeline";

/** Runs `action` and returns the ValidationError it throws. */
async function rejection(action: () => unknown): Promise<ValidationError> {
  try {
    await action();
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    return error as ValidationError;
  }
  throw new Error("expected a ValidationError");
}

describe("boundedText", () => {
  it("trims text and turns blanks into null", () => {
    expect(boundedText("  hello ", "f", "Field", 10)).toBe("hello");
    expect(boundedText("   ", "f", "Field", 10)).toBeNull();
    expect(boundedText(null, "f", "Field", 10)).toBeNull();
  });

  it("rejects over-long text instead of cutting it", async () => {
    const error = await rejection(() => boundedText("x".repeat(11), "about", "About", 10));
    expect(error).toMatchObject({ field: "about", message: "About must be 10 characters or fewer" });
  });

  it("enforces required and minimum length", async () => {
    expect((await rejection(() => boundedText("", "name", "Name", 10, { required: true }))).message).toBe("Name is required");
    expect((await rejection(() => boundedText("a", "name", "Name", 10, { min: 2 }))).field).toBe("name");
  });
});

describe("emailAddress", () => {
  it("tidies a good address and refuses a wrong one", () => {
    expect(emailAddress(" Asha@Example.com ")).toBe("asha@example.com");
    for (const wrong of ["", "asha", "asha@", "a b@example.com", `${"a".repeat(250)}@example.com`]) expect(() => emailAddress(wrong)).toThrow(/whole e-mail/);
  });

  it("answers at once on a text made to keep the server busy", () => {
    const started = performance.now();
    expect(() => emailAddress(`a@${".".repeat(200_000)}@`)).toThrow(/whole e-mail/);
    expect(performance.now() - started).toBeLessThan(200);
  });
});

describe("boundedList", () => {
  it("drops blanks and duplicates", () => {
    expect(boundedList(" a, b ,, a ", "zones", "zones", { count: 5, length: 5 })).toEqual(["a", "b"]);
  });

  it("rejects too many or too long items", async () => {
    expect((await rejection(() => boundedList("a,b,c", "zones", "zones", { count: 2, length: 5 }))).field).toBe("zones");
    expect((await rejection(() => boundedList("abcdef", "zones", "zones", { count: 2, length: 5 }))).field).toBe("zones");
  });
});

describe("validateProfile", () => {
  const input = (overrides: Partial<ParticipantProfileInput> = {}): ParticipantProfileInput => ({
    eventId: "event", attendeeId: "attendee", designation: "Engineer", domain: "AI", aboutMe: "I build things",
    selfDescription: null, yearsOfExperience: 3, mostImpressiveBuild: "Teaching after work", intent: Intent.NETWORKING,
    interests: ["rag", " rag ", ""], ...overrides,
  });

  it("accepts a filled profile and cleans the interests", () => {
    expect(validateProfile(input()).interests).toEqual(["rag"]);
  });

  it.each([
    ["designation", { designation: " " }],
    ["domain", { domain: null }],
    ["mostImpressiveBuild", { mostImpressiveBuild: "" }],
    ["interests", { interests: [" "] }],
    ["aboutMe", { aboutMe: "x".repeat(LIMITS.aboutMe + 1) }],
    ["yearsOfExperience", { yearsOfExperience: 81 }],
    ["interests", { interests: Array.from({ length: LIMITS.interestCount + 1 }, (_, i) => `topic ${i}`) }],
  ] as const)("names the %s field when it is invalid", async (field, overrides) => {
    expect((await rejection(() => validateProfile(input(overrides)))).field).toBe(field);
  });
});

describe("the five questions", () => {
  it("leaves the longer introduction optional", () => {
    const profile = validateProfile({ eventId: "e", attendeeId: "a", designation: "Teacher", domain: "Education", aboutMe: " ", mostImpressiveBuild: "Evening classes", intent: Intent.NETWORKING, interests: ["AI"] });
    expect(profile).toMatchObject({ aboutMe: null, selfDescription: null, yearsOfExperience: null });
  });

  it("reports every missing answer together", () => {
    const empty = { eventId: "e", attendeeId: "a", designation: "", domain: null, aboutMe: null, mostImpressiveBuild: null, intent: "" as Intent, interests: [] };
    try {
      validateProfile(empty);
      expect.unreachable();
    } catch (error) {
      expect((error as ValidationErrors).errors.map((item) => item.field)).toEqual(["intent", "designation", "domain", "interests", "mostImpressiveBuild"]);
    }
  });

  it("selects the listed field, or keeps another one as text", () => {
    expect(fieldChoice("education")).toEqual({ choice: "Education", other: "" });
    expect(fieldChoice("Game design")).toEqual({ choice: OTHER_FIELD, other: "Game design" });
    expect(fieldChoice(null)).toEqual({ choice: "", other: "" });
  });
});

describe("event settings", () => {
  const events = {
    findOrganization: vi.fn(async () => ({ id: "org" })),
    hasOrganizationAccess: vi.fn(async () => true),
    organizerRoles: vi.fn(async () => ({ event: "owner", organization: null })),
    create: vi.fn(async (record) => record),
    update: vi.fn(async (_id, details) => details),
    setStatus: vi.fn(async () => {}),
  };
  const repository = events as unknown as EventRepository;
  const form: EventForm = { name: "AI Meetup", description: "An evening of demos", startsAt: "2027-01-09T17:00", endsAt: "2027-01-09T21:00", venue: "Riverside Hall" };
  const now = new Date("2026-12-25T00:00:00Z");
  const create = (overrides: Partial<EventForm> = {}) => createEvent({ ...form, organizationSlug: "org", organizerId: "me", now, ...overrides }, repository);
  const update = (overrides: Record<string, unknown> = {}) =>
    updateEvent({ ...form, eventId: "event", organizerId: "me", timeZone: "Asia/Kolkata", intents: ["NETWORKING"], zones: [], ...overrides }, repository);

  it("makes the link from the name, and reads the times in the event's zone", async () => {
    await expect(create()).resolves.toMatchObject({ slug: "ai-meetup", startsAt: new Date("2027-01-09T11:30:00Z"), endsAt: new Date("2027-01-09T15:30:00Z") });
  });

  it("finds another link when the name is taken by any community", async () => {
    events.create.mockRejectedValueOnce(Object.assign(new Error("duplicate"), { code: "23505" }));
    await expect(create()).resolves.toMatchObject({ slug: "ai-meetup-2027-01" });
  });

  it("reports everything missing together", async () => {
    const error = await create({ name: "", description: " ", startsAt: "", endsAt: "soon", venue: "" }).catch((caught) => caught);
    expect((error as ValidationErrors).errors.map((item) => item.field)).toEqual(["name", "description", "startsAt", "endsAt", "venue"]);
  });

  it.each([
    ["name", { name: "A" }],
    ["description", { description: "x".repeat(LIMITS.eventDescription + 1) }],
    ["endsAt", { endsAt: "2027-01-09T16:00" }],
    ["endsAt", { startsAt: "2026-01-09T16:00", endsAt: "2026-01-09T18:00" }],
  ] as const)("rejects a wrong %s", async (field, overrides) => {
    expect((await rejection(() => create(overrides))).field).toBe(field);
  });

  it("tidies goals and places on update", async () => {
    await expect(update({ intents: ["networking", " hiring "], zones: ["Hall", "", "Hall"] }))
      .resolves.toMatchObject({ intents: ["NETWORKING", "HIRING"], zones: ["Hall"] });
  });

  it.each([
    ["intents", { intents: ["PARTYING"] }],
    ["intents", { intents: [""] }],
    ["zones", { zones: Array.from({ length: LIMITS.zoneCount + 1 }, (_, i) => `Zone ${i}`) }],
  ] as const)("rejects wrong %s on update", async (field, overrides) => {
    expect((await rejection(() => update(overrides))).field).toBe(field);
  });

  it("opens an event only once it has a date and a venue, and never finishes a draft", async () => {
    const event = { id: "event", status: "draft", starts_at: new Date(), ends_at: new Date(), venue: "Hall" } as EventRecord;
    const set = (changes: Partial<EventRecord>, status: "open" | "closed") => setEventStatus({ event: { ...event, ...changes }, organizerId: "me", status }, repository);
    await expect(set({ venue: null }, "open")).rejects.toThrow(/date and venue/);
    await expect(set({}, "closed")).rejects.toThrow(/Open the event/);
    await set({}, "open");
    expect(events.setStatus).toHaveBeenCalledWith("event", "open");
  });
});

describe("search query", () => {
  const pipeline = { run: vi.fn(async () => []) } as unknown as MatchingPipeline;
  const search = (query: string) => searchParticipants({ eventId: "event", participantId: "me", query }, { pipeline });

  it("passes the trimmed query to the pipeline", async () => {
    await search("  climate AI ");
    expect(pipeline.run).toHaveBeenCalledWith(expect.objectContaining({ query: "climate AI", mode: "search" }));
  });

  it("rejects blank and over-long queries", async () => {
    expect((await rejection(() => search("  "))).field).toBe("query");
    expect((await rejection(() => search("x".repeat(LIMITS.searchQuery + 1)))).field).toBe("query");
  });
});
