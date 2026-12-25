import { describe, expect, it, vi } from "vitest";
import { MatchingPipeline } from "@/src/domain/matching/pipeline";
import {
  lexicalRelevance, lexicalTsQuery, queryRelevance, queryTerms, searchScore,
} from "@/src/domain/matching/search-query";
import type { ParticipantRepository } from "@/src/application/ports/participant-repository";
import { Intent } from "@/src/domain/participant/intent";
import type { ParticipantProfile } from "@/src/domain/participant/participant.entity";

const profile = (attendeeId: string, overrides: Partial<ParticipantProfile> = {}): ParticipantProfile => ({
  eventId: "event", attendeeId, name: attendeeId, designation: null, domain: null, aboutMe: null,
  selfDescription: null, yearsOfExperience: null, mostImpressiveBuild: null,
  intent: Intent.NETWORKING, interests: [], visible: true, profileComplete: true, embedding: null, ...overrides,
});

const designer = profile("designer", { designation: "Product Designer", domain: "Design", aboutMe: "Designing climate tools", interests: ["climate"] });
const engineer = profile("engineer", { designation: "ML Engineer", domain: "AI", aboutMe: "Builds retrieval systems", interests: ["rag", "search"] });
const founder = profile("founder", { designation: "Founder", domain: "AI", aboutMe: "Hiring engineers", intent: Intent.HIRING, interests: ["search"] });

describe("query terms and relevance", () => {
  it("keeps meaningful words only", () => {
    expect(queryTerms("Someone working on Climate design, with RAG!")).toEqual(["climate", "design", "rag"]);
  });

  it("matches words by prefix against the profile", () => {
    expect(lexicalRelevance(["climat", "design"], designer)).toBe(1);
    expect(lexicalRelevance(["climate", "rag"], engineer)).toBe(0.5);
    expect(lexicalRelevance([], engineer)).toBe(0);
  });

  it("prefers semantic relevance when both vectors exist", () => {
    const withVector = { ...engineer, embedding: [1, 0] };
    expect(queryRelevance(["nothing"], [1, 0], withVector)).toBeCloseTo(1);
    expect(queryRelevance(["rag"], null, withVector)).toBe(1);
  });

  it("weights query relevance over personal compatibility", () => {
    expect(searchScore(1, 0)).toBe(60);
    expect(searchScore(0, 100)).toBe(40);
  });

  it("finds other forms of a word", () => {
    const maker = profile("maker", { mostImpressiveBuild: "A robot for small companies", selfDescription: "Want to hire" });
    for (const term of ["robots", "company", "hiring"]) expect(lexicalRelevance([term], maker)).toBe(1);
    expect(lexicalRelevance(["glass"], profile("x", { aboutMe: "gladly" }))).toBe(0);
    expect(lexicalTsQuery(["robots", "ios"])).toBe("robot:* | ios:*");
  });

  it("builds a prefix OR query from safe words", () => {
    expect(lexicalTsQuery(["climate", "ml"])).toBe("climate:* | ml:*");
    expect(lexicalTsQuery([])).toBeNull();
  });
});

function searchPipeline(candidates: ParticipantProfile[], viewer: ParticipantProfile, cached: string[] | null = null) {
  const participants = {
    findProfile: vi.fn(async () => viewer),
    searchIds: vi.fn(async () => candidates.map((c) => c.attendeeId)),
    findCandidatesByIds: vi.fn(async (_event: string, ids: string[]) => candidates.filter((c) => ids.includes(c.attendeeId))),
    setEmbedding: vi.fn(),
    corpusRevision: vi.fn(async () => 1),
  } as unknown as ParticipantRepository;
  const cache = {
    get: vi.fn(async () => cached), set: vi.fn(async () => {}), getVector: vi.fn(async () => null), setVector: vi.fn(async () => {}),
    acquire: vi.fn(async () => "token"), release: vi.fn(async () => {}),
  };
  const matches = { save: vi.fn(), listForParticipant: vi.fn() };
  const pipeline = new MatchingPipeline(participants, matches, { id: "test-embeddings", embed: vi.fn(async () => null) }, null, cache);
  return { pipeline, participants, cache, matches };
}

const search = (pipeline: MatchingPipeline, query: string) =>
  pipeline.run({ eventId: "event", participantId: "viewer", mode: "search", query }).then((ranked) => ranked.map((c) => c.participant.attendeeId));

describe("search pipeline", () => {
  const viewer = profile("viewer", { domain: "AI", interests: ["search"] });

  it("ranks by the query: different queries, different order", async () => {
    const { pipeline } = searchPipeline([designer, engineer, founder], viewer);
    expect((await search(pipeline, "climate designer"))[0]).toBe("designer");
    expect((await search(pipeline, "retrieval engineer"))[0]).toBe("engineer");
  });

  it("still ranks personally: the same query orders differently for different people", async () => {
    const twins = [profile("ai-person", { domain: "AI", interests: ["search"], aboutMe: "Builds products" }),
      profile("design-person", { domain: "Design", interests: ["climate"], aboutMe: "Builds products" })];
    const aiViewer = await search(searchPipeline(twins, profile("viewer", { domain: "AI", interests: ["search"] })).pipeline, "products");
    const designViewer = await search(searchPipeline(twins, profile("viewer", { domain: "Design", interests: ["climate"] })).pipeline, "products");
    expect(aiViewer[0]).toBe("ai-person");
    expect(designViewer[0]).toBe("design-person");
  });

  it("finds people whose goal does not fit the searcher's", async () => {
    const { pipeline, participants } = searchPipeline([profile("hirer", { intent: Intent.HIRING, aboutMe: "tutoring" })], { ...viewer, intent: Intent.INVESTING });
    expect(await search(pipeline, "tutoring")).toEqual(["hirer"]);
    expect(participants.searchIds).toHaveBeenCalledWith(expect.objectContaining({ welcomedIntents: null }));
  });

  it("passes the words to retrieval and saves nothing", async () => {
    const { pipeline, participants, matches } = searchPipeline([engineer], viewer);
    await search(pipeline, "RAG engineers");
    expect(participants.searchIds).toHaveBeenCalledWith(expect.objectContaining({ terms: ["rag", "engineers"] }));
    expect(matches.save).not.toHaveBeenCalled();
  });

  it("reuses a shared result instead of asking the database again", async () => {
    const { pipeline, participants } = searchPipeline([designer, engineer, founder], viewer, ["designer", "engineer", "founder"]);
    expect(await search(pipeline, "search")).toHaveLength(3);
    expect(participants.searchIds).not.toHaveBeenCalled();
  });

  it("keys the shared result by the words, ignoring case and spaces", async () => {
    const { pipeline, cache } = searchPipeline([engineer], viewer);
    await search(pipeline, "search");
    await search(pipeline, "  SEARCH ");
    await search(pipeline, "design");
    const keys = cache.set.mock.calls.map((call) => call[0]);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
  });
});
