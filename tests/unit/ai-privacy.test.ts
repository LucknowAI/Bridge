/** The Privacy Policy says names, e-mails, phones and links never go to the AI service. This holds it to that. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { Intent } from "@/src/domain/participant/intent";
import { profileText, type ParticipantProfile } from "@/src/domain/participant/participant.entity";
import { nameTsQuery, queryRelevance } from "@/src/domain/matching/search-query";
import { GeminiLlmProvider } from "@/src/infrastructure/providers/gemini-llm.provider";

const PRIVATE = ["Meera Joshi", "meera@example.com", "+919000000000", "linkedin.com/in/meera", "github.com/meera", "meera.design"];
const meera: ParticipantProfile = {
  eventId: "event", attendeeId: "a1", name: PRIVATE[0], email: PRIVATE[1], phone: PRIVATE[2], linkedinUrl: PRIVATE[3], githubUrl: PRIVATE[4], portfolioUrl: PRIVATE[5],
  designation: "Designer", domain: "Health", aboutMe: "Apps for clinics", selfDescription: null, yearsOfExperience: null, mostImpressiveBuild: "A ward app",
  intent: Intent.NETWORKING, interests: ["AI"], visible: true,
};

describe("what the AI service is sent", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("describes a person without saying who they are", () => {
    const text = profileText(meera);
    expect(text).toContain("Apps for clinics");
    for (const secret of PRIVATE) expect(text).not.toContain(secret);
  });

  it("asks for an order without names or contacts", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    const fetch = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "[]" }] } }] })));
    vi.stubGlobal("fetch", fetch);
    await new GeminiLlmProvider().rerank(meera, [{ participant: meera, score: 1, scoreBreakdown: {}, mutualInterest: false, reason: null }]);
    const sent = JSON.stringify(fetch.mock.calls[0]);
    expect(sent).toContain("Apps for clinics");
    for (const secret of PRIVATE) expect(sent).not.toContain(secret);
  });

  it("still finds someone by name, without the service", () => {
    expect(queryRelevance(["meera"], [1, 0], { ...meera, embedding: [0, 1] })).toBe(1);
    expect(nameTsQuery(["meera", "joshi"])).toBe("meera | joshi");
  });
});
