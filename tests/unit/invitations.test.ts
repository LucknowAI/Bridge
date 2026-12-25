import { describe, expect, it, vi } from "vitest";
import { canInvite, invitationState, RESEND_AFTER_MINUTES, type InvitationFacts } from "@/src/domain/participant/invitation";
import { addAttendee, correctAddress, inviteAttendees, remindAttendees, setAttendeeAccess } from "@/src/application/use-cases/manage-invitations";
import type { EventRecord, EventRepository } from "@/src/application/ports/event-repository";
import { renderInvitationEmail, renderReminderEmail } from "@match-maker/email";

const NOW = Date.parse("2026-10-19T12:00:00Z");
const facts = (overrides: Partial<InvitationFacts>): InvitationFacts => ({
  revokedAt: null, profileUpdatedAt: null, claimedAt: null, queuedAt: null, invitedAt: null, inviteError: null, ...overrides,
});
const at = (minutesAgo: number) => new Date(NOW - minutesAgo * 60_000);

describe("invitationState", () => {
  it.each([
    [facts({}), "not_invited"],
    [facts({ invitedAt: at(1) }), "invited"],
    [facts({ queuedAt: at(1) }), "sending"],
    [facts({ queuedAt: at(5), invitedAt: at(4) }), "invited"],
    [facts({ queuedAt: at(1), inviteError: "bounced" }), "failed"],
    [facts({ invitedAt: at(5), claimedAt: at(1) }), "claimed"],
    [facts({ claimedAt: at(5), profileUpdatedAt: at(1) }), "complete"],
    [facts({ profileUpdatedAt: at(5), revokedAt: at(1) }), "removed"],
  ] as const)("%o is %s", (input, state) => {
    expect(invitationState(input)).toBe(state);
  });

  it("allows a resend only after the waiting period, and never after claiming or removal", () => {
    expect(canInvite(facts({}), NOW)).toBe(true);
    expect(canInvite(facts({ invitedAt: at(RESEND_AFTER_MINUTES - 1) }), NOW)).toBe(false);
    expect(canInvite(facts({ invitedAt: at(RESEND_AFTER_MINUTES) }), NOW)).toBe(true);
    expect(canInvite(facts({ queuedAt: at(1) }), NOW)).toBe(false);
    expect(canInvite(facts({ queuedAt: at(1), inviteError: "bounced" }), NOW)).toBe(true);
    expect(canInvite(facts({ claimedAt: at(1) }), NOW)).toBe(false);
    expect(canInvite(facts({ revokedAt: at(1) }), NOW)).toBe(false);
  });
});

const NOBODY = { event: null, organization: null };
function ports(role: string | null = "owner") {
  const events = {
    queueInvitations: vi.fn(async () => 2),
    queueReminders: vi.fn(async () => 3),
    rosterPerson: vi.fn(async (): Promise<unknown> => null),
    clearOptOut: vi.fn(async () => {}),
    importRoster: vi.fn(async () => ({})),
    correctEmail: vi.fn(async (): Promise<unknown> => ({ id: "new-id" })),
    setRevoked: vi.fn(async () => true),
    organizerRoles: vi.fn(async () => role ? { event: role, organization: null } : NOBODY),
  };
  const audit = { record: vi.fn(async () => {}), recent: vi.fn() };
  const limiter = { consume: vi.fn(async () => true) };
  return { deps: { events: events as unknown as EventRepository, limiter, audit }, events, limiter, audit };
}
const open = { id: "event", status: "open" } as EventRecord;
const by = { event: open, organizerId: "organizer" };

describe("inviting and reminding", () => {
  it("hands everyone's invitations to the worker and notes who did it", async () => {
    const { deps, events, audit } = ports();
    expect(await inviteAttendees(by, deps)).toBe(2);
    expect(events.queueInvitations).toHaveBeenCalledWith("event", null, RESEND_AFTER_MINUTES);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: "invitations.sent", actorId: "organizer", details: expect.objectContaining({ queued: 2 }) }));
  });

  it("explains why one person cannot be invited again yet", async () => {
    const { deps, events } = ports();
    events.queueInvitations.mockResolvedValue(0);
    events.rosterPerson.mockResolvedValue({ id: "a", email: "a@example.com" });
    await expect(inviteAttendees({ ...by, attendeeId: "a" }, deps)).rejects.toThrow(/cannot be invited right now/);
  });

  it("writes to nobody before the event is open", async () => {
    const { deps, events } = ports();
    const draft = { ...by, event: { ...open, status: "draft" } as EventRecord };
    await expect(inviteAttendees(draft, deps)).rejects.toThrow(/Open the event first/);
    await expect(remindAttendees(draft, deps)).rejects.toThrow(/while the event is open/);
    expect(events.queueInvitations).not.toHaveBeenCalled();
    expect(events.queueReminders).not.toHaveBeenCalled();
  });

  it("reminds at most once a day", async () => {
    const { deps, events } = ports();
    expect(await remindAttendees(by, deps)).toBe(3);
    expect(events.queueReminders).toHaveBeenCalledWith("event", 24);
  });
});

describe("adding one person", () => {
  it("adds and invites them when the event is open, and only adds them before", async () => {
    const { deps, events } = ports();
    events.rosterPerson.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "p" });
    expect(await addAttendee({ ...by, name: " Asha ", email: " Asha@Example.com " }, deps)).toEqual({ invited: true });
    expect(events.importRoster).toHaveBeenCalledWith("event", [expect.objectContaining({ name: "Asha", email: "asha@example.com" })]);
    expect(events.queueInvitations).toHaveBeenCalledWith("event", "p", RESEND_AFTER_MINUTES);
    expect(await addAttendee({ ...by, event: { ...open, status: "draft" } as EventRecord, name: "Ravi", email: "ravi@example.com" }, deps)).toEqual({ invited: false });
  });

  it("refuses a wrong address, a missing name and someone already there", async () => {
    const { deps, events } = ports();
    await expect(addAttendee({ ...by, name: "Asha", email: "asha@" }, deps)).rejects.toThrow(/whole e-mail address/);
    await expect(addAttendee({ ...by, name: " ", email: "asha@example.com" }, deps)).rejects.toThrow(/their name/);
    events.rosterPerson.mockResolvedValue({ id: "p" });
    await expect(addAttendee({ ...by, name: "Asha", email: "asha@example.com" }, deps)).rejects.toThrow(/on the list already/);
  });
});

describe("correcting an address", () => {
  it("moves the place on the list and invites the new address", async () => {
    const { deps, events } = ports();
    events.rosterPerson.mockResolvedValue({ id: "old-id", email: "wrong@example.com" });
    expect(await correctAddress({ ...by, attendeeId: "old-id", email: "right@example.com" }, deps)).toBe("new-id");
    expect(events.queueInvitations).toHaveBeenCalledWith("event", "new-id", RESEND_AFTER_MINUTES);
  });

  it("never touches someone who has signed in", async () => {
    const { deps, events } = ports();
    events.rosterPerson.mockResolvedValue({ id: "old-id", email: "mine@example.com" });
    events.correctEmail.mockResolvedValue("signed in");
    await expect(correctAddress({ ...by, attendeeId: "old-id", email: "thief@example.com" }, deps)).rejects.toThrow(/cannot be changed here/);
    expect(events.queueInvitations).not.toHaveBeenCalled();
  });
});

describe("writing to one address again and again", () => {
  it("stops before anything changes, whichever way it is tried", async () => {
    const { deps, events, limiter } = ports();
    limiter.consume.mockResolvedValue(false);
    await expect(addAttendee({ ...by, name: "Asha", email: "asha@example.com" }, deps)).rejects.toThrow(/several times today/);
    events.rosterPerson.mockResolvedValue({ id: "p", email: "asha@example.com" });
    await expect(inviteAttendees({ ...by, attendeeId: "p" }, deps)).rejects.toThrow(/several times today/);
    await expect(correctAddress({ ...by, attendeeId: "p", email: "other@example.com" }, deps)).rejects.toThrow(/several times today/);
    for (const change of [events.importRoster, events.correctEmail, events.queueInvitations]) expect(change).not.toHaveBeenCalled();
  });

  it("does not hold back a whole list", async () => {
    const { deps, limiter } = ports();
    limiter.consume.mockResolvedValue(false);
    expect(await inviteAttendees(by, deps)).toBe(2);
  });
});

describe("who may do it", () => {
  it("refuses anyone who is not an organiser of the event", async () => {
    const { deps, events } = ports(null);
    await expect(inviteAttendees(by, deps)).rejects.toThrow(/not an organiser/);
    await expect(remindAttendees(by, deps)).rejects.toThrow(/not an organiser/);
    await expect(addAttendee({ ...by, name: "A", email: "a@example.com" }, deps)).rejects.toThrow(/not an organiser/);
    await expect(correctAddress({ ...by, attendeeId: "a", email: "a@example.com" }, deps)).rejects.toThrow(/not an organiser/);
    await expect(setAttendeeAccess({ eventId: "event", organizerId: "x", attendeeId: "a", revoked: true }, deps)).rejects.toThrow(/not an organiser/);
    for (const change of [events.queueInvitations, events.importRoster, events.correctEmail, events.setRevoked]) expect(change).not.toHaveBeenCalled();
  });

  it("lets a day-to-day organiser invite, but not change the list", async () => {
    const { deps } = ports("organizer");
    await expect(inviteAttendees(by, deps)).resolves.toBe(2);
    await expect(addAttendee({ ...by, name: "A", email: "a@example.com" }, deps)).rejects.toThrow(/Only event owners and admins/);
  });

  it("refuses to remove someone not on the list, and notes a removal", async () => {
    const { deps, events, audit } = ports();
    await setAttendeeAccess({ eventId: "event", organizerId: "organizer", attendeeId: "a", revoked: true }, deps);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: "access.removed", subjectId: "a" }));
    events.setRevoked.mockResolvedValue(false);
    await expect(setAttendeeAccess({ eventId: "event", organizerId: "organizer", attendeeId: "x", revoked: true }, deps)).rejects.toThrow(/not on the event roster/);
  });
});

describe("the e-mails", () => {
  it.each([renderInvitationEmail, renderReminderEmail])("link to the event, say when it is, and escape names", (render) => {
    const mail = render({ name: "<script>", eventName: "Summit & Co", organizationName: "Acme", when: "Sat 9 Jan 2027, 5:00 pm · Hall", eventUrl: "https://bridge.example.com/e/summit" });
    expect(mail.subject).toContain("Summit & Co");
    for (const part of [mail.text, mail.html]) expect(part).toContain("https://bridge.example.com/e/summit");
    expect(mail.text).toContain("5:00 pm");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.html).not.toContain("<script>");
  });
});
