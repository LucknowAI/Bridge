import { describe, expect, it } from "vitest";
import { commonGround, iceBreaker } from "@/src/domain/matching/ice-breakers";
import { Intent } from "@/src/domain/participant/intent";

const person = (overrides: Partial<Parameters<typeof iceBreaker>[0]> = {}): Parameters<typeof iceBreaker>[0] => ({
  designation: null, domain: null, interests: [], intent: Intent.NETWORKING, mostImpressiveBuild: null, selfDescription: null, ...overrides,
});

describe("commonGround", () => {
  it("matches topics ignoring case and lists each once", () => {
    expect(commonGround(person({ domain: "design", interests: ["AI", "climate"] }), person({ domain: "Design", interests: ["ai", "Climate", "design", "music"] })))
      .toEqual(["Design", "ai", "Climate"]);
  });
  it("is empty when nothing is shared", () => expect(commonGround(person(), person({ interests: ["AI"] }))).toEqual([]));
});

describe("iceBreaker", () => {
  it("starts from what the two came for when it fits both ways", () => {
    expect(iceBreaker(person({ intent: Intent.HIRING }), person({ intent: Intent.LOOKING_FOR_WORK, mostImpressiveBuild: "A robot" }))).toMatch(/looking for work/);
  });
  it("quotes what they built, shortened at a word", () => {
    const opener = iceBreaker(person(), person({ mostImpressiveBuild: `${"word ".repeat(40)}` }));
    expect(opener).toMatch(/word…”$/);
    expect(opener.length).toBeLessThan(130);
  });
  it("falls back to shared topics, then the role, then the event", () => {
    expect(iceBreaker(person({ interests: ["AI"] }), person({ interests: ["AI"] }))).toMatch(/care about AI/);
    expect(iceBreaker(person(), person({ designation: "ML Engineer" }))).toMatch(/as an ML Engineer/);
    expect(iceBreaker(person(), person())).toMatch(/brought them/);
  });
});
