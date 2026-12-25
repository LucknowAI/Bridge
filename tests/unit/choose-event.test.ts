import { describe, expect, it } from "vitest";
import { startingPath, type EventChoices } from "@/src/application/use-cases/choose-event";
import type { AttendedEvent } from "@/src/application/ports/event-repository";

const event = (slug: string, status: AttendedEvent["status"] = "open") => ({ slug, status, name: slug }) as AttendedEvent;
const choices = (given: Partial<EventChoices>): EventChoices => ({ communities: [], keeper: false, open: [], others: [], ...given });
const community = { slug: "acme", name: "Acme" };

describe("where someone goes after signing in", () => {
  it("goes straight in when there is one place", () => {
    expect(startingPath(choices({ open: [event("meetup")], others: [event("old", "closed")] }))).toBe("/e/meetup");
    expect(startingPath(choices({ communities: [community] }))).toBe("/orgs/acme/events");
  });

  it("asks when there are several, or when an organiser is also attending", () => {
    expect(startingPath(choices({ open: [event("a"), event("b")] }))).toBe("/my-events");
    expect(startingPath(choices({ open: [event("a")], communities: [community] }))).toBe("/my-events");
  });

  it("sends a Bridge Keeper to their pages, or asks when they have another place", () => {
    expect(startingPath(choices({ keeper: true }))).toBe("/keepers");
    expect(startingPath(choices({ keeper: true, open: [event("a")] }))).toBe("/my-events");
  });

  it("falls back to finished or coming events, then to nowhere", () => {
    expect(startingPath(choices({ others: [event("old", "closed")] }))).toBe("/e/old");
    expect(startingPath(choices({ others: [event("old", "closed"), event("next", "draft")] }))).toBe("/my-events");
    expect(startingPath(choices({}))).toBeNull();
  });
});
