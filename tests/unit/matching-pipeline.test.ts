import { describe, expect, it, vi } from "vitest";
import { MATCHING_PIPELINE_VERSION, MatchingPipeline } from "@/src/domain/matching/pipeline";
import type { LlmProvider } from "@/src/application/ports/llm-provider";
import type { MatchRepository } from "@/src/application/ports/match-repository";
import type { ParticipantRepository } from "@/src/application/ports/participant-repository";
import { Intent } from "@/src/domain/participant/intent";
import type { ParticipantProfile } from "@/src/domain/participant/participant.entity";

const profile = (attendeeId: string, overrides: Partial<ParticipantProfile> = {}): ParticipantProfile => ({
  eventId: "event", attendeeId, name: attendeeId, designation: null, domain: null, aboutMe: null,
  selfDescription: null, yearsOfExperience: null, mostImpressiveBuild: null,
  intent: Intent.NETWORKING, interests: [], visible: true, profileComplete: true, embedding: null, ...overrides,
});

// "strong" outscores "weak" on domain and shared interests, so score order is strong → weak.
const viewer = profile("viewer", { domain: "Machine Learning", interests: ["rag", "agents"] });
const strong = profile("strong", { domain: "Machine Learning", interests: ["rag", "agents"] });
const weak = profile("weak", { domain: "Cybersecurity", interests: ["kubernetes"] });

function setup(llm: LlmProvider | null, earlier: unknown[] = [strong]) {
  const participants = {
    findProfile: vi.fn(async () => viewer),
    listCandidates: vi.fn(async () => [weak, strong]),
    setEmbedding: vi.fn(),
  } as unknown as ParticipantRepository;
  const matches = { save: vi.fn(), listForParticipant: vi.fn(async () => earlier as never[]) } satisfies MatchRepository;
  const embeddings = { id: "test", embed: vi.fn(async (): Promise<number[] | null> => null) };
  const cache = { get: vi.fn(), set: vi.fn() };
  const pipeline = new MatchingPipeline(participants, matches, embeddings, llm, cache);
  return { pipeline, matches, embeddings };
}

const run = (pipeline: MatchingPipeline) =>
  pipeline.run({ eventId: "event", participantId: "viewer", mode: "profile" });
const ids = (candidates: Array<{ participant: ParticipantProfile }>) => candidates.map((c) => c.participant.attendeeId);

describe("matching pipeline persistence", () => {
  it("persists the reranked order, not the numeric score order", async () => {
    const llm: LlmProvider = {
      id: "test-model",
      rerank: vi.fn(async (_viewer, candidates) => [...candidates].reverse()),
    };
    const { pipeline, matches } = setup(llm);
    const result = await run(pipeline);

    expect(result[0].score).toBeLessThan(result[1].score);
    expect(ids(result)).toEqual(["weak", "strong"]);
    const [, , saved, version] = matches.save.mock.calls[0];
    expect(ids(saved)).toEqual(["weak", "strong"]);
    expect(version).toBe(`${MATCHING_PIPELINE_VERSION}+llm:test-model`);
  });

  it("records the scored fallback and keeps a reason for every match", async () => {
    const llm: LlmProvider = { id: "test-model", rerank: vi.fn(async () => { throw new Error("timeout"); }) };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { pipeline, matches } = setup(llm);
    await run(pipeline);

    const [, , saved, version] = matches.save.mock.calls[0];
    expect(ids(saved)).toEqual(["strong", "weak"]);
    expect(version).toBe(`${MATCHING_PIPELINE_VERSION}+score`);
    expect(saved.every((candidate: { reason: string | null }) => Boolean(candidate.reason))).toBe(true);
  });

  it("fills a reason the model left out", async () => {
    const llm: LlmProvider = { id: "test-model", rerank: vi.fn(async (_viewer, candidates) => candidates) };
    const { pipeline } = setup(llm);
    const result = await run(pipeline);
    expect(result.every((candidate) => Boolean(candidate.reason))).toBe(true);
  });

  it("shows someone's very first list at once, then replaces it with the model's order", async () => {
    let answer!: () => void;
    const llm: LlmProvider = { id: "test-model", promptVersion: "p", rerank: vi.fn((_viewer, candidates) => new Promise((resolve) => { answer = () => resolve([...candidates].reverse()); })) };
    const { pipeline, matches } = setup(llm, []);
    const running = run(pipeline);
    await vi.waitFor(() => expect(llm.rerank).toHaveBeenCalled());
    // The model is still thinking, and the person has a list already.
    expect(matches.save).toHaveBeenCalledTimes(1);
    expect(ids(matches.save.mock.calls[0][2])).toEqual(["strong", "weak"]);
    answer();
    await running;
    expect(ids(matches.save.mock.calls[1][2])).toEqual(["weak", "strong"]);
  });

  it("still makes a list when the profile cannot be turned into a vector", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { pipeline, embeddings, matches } = setup(null);
    embeddings.embed.mockRejectedValue(new Error("service down"));
    expect(ids(await run(pipeline))).toEqual(["strong", "weak"]);
    expect(matches.save).toHaveBeenCalledTimes(1);
  });
});
