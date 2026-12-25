import type pg from "pg";
import { matchingJobs, query, safety, transaction } from "@match-maker/db";
import { lexicalTsQuery, nameTsQuery } from "../../domain/matching/search-query";
import type { CandidateQuery, ParticipantRepository } from "../../application/ports/participant-repository";
import { Intent } from "../../domain/participant/intent";
import { linksOf } from "../../domain/participant/profile-links";
import type { ParticipantProfile, ParticipantProfileInput } from "../../domain/participant/participant.entity";

interface ProfileRow {
  event_id: string;
  attendee_id: string;
  name: string | null;
  email?: string | null;
  phone?: string | null;
  designation: string | null;
  domain: string | null;
  about_me: string | null;
  self_description: string | null;
  years_of_experience: number | null;
  most_impressive_build: string | null;
  intent: string;
  interests: string[] | null;
  visible: boolean;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  share_email?: boolean;
  share_phone?: boolean;
  embedding?: string | null;
  viewer_similarity?: number | null;
  query_similarity?: number | null;
  profile_updated_at?: Date | null;
  profile_revision?: number;
  embedding_model?: string | null;
}

/**
 * What the person saved. Until their first save the roster's details stand
 * in, so the questions come pre-filled; afterwards an answer they cleared
 * stays cleared.
 */
const OWN_COLUMNS = ["designation", "domain", "about_me", "self_description", "years_of_experience", "most_impressive_build"]
  .map((column) => `case when p.profile_updated_at is null then coalesce(p.${column}, a.${column}) else p.${column} end as ${column}`).join(",\n  ");
const PROFILE_COLUMNS = `p.event_id, a.id as attendee_id, a.name,
  ${OWN_COLUMNS},
  p.intent, p.interests,
  p.visible, p.linkedin_url, p.github_url, p.portfolio_url, p.profile_updated_at, p.profile_revision::int as profile_revision, p.embedding_model`;
const PROFILE_FROM = `from event_participants p
  join registered_attendees a on a.id = p.attendee_id`;
/**
 * Who other participants may see as a candidate: on this event's roster (the
 * join), visible, named, and with a saved event profile. Every results path —
 * fresh retrieval, cached ids, saved matches — applies this same rule.
 */
/** Cosine similarity as 0 to 1, the scale the scorers use; null when either vector is missing. */
const closeness = (one: string, other: string) => `(2 - (${one} <=> ${other})) / 2`;

/** Profile text searched when no embeddings are available, with what they came for. */
const SEARCH_DOCUMENT = `to_tsvector('simple', concat_ws(' ', a.name, replace(p.intent, '_', ' '), p.designation, p.domain, p.about_me,
  p.self_description, p.most_impressive_build, array_to_string(p.interests, ' ')))`;

export const ELIGIBLE_CANDIDATE = `p.visible = true and a.name is not null and p.profile_updated_at is not null and p.revoked_at is null`;

export class PostgresParticipantRepository implements ParticipantRepository {
  async findProfile(eventId: string, attendeeId: string, options: { withVector?: boolean } = {}): Promise<ParticipantProfile | null> {
    const { rows } = await query<ProfileRow>(
      `select ${PROFILE_COLUMNS}${options.withVector ? ", p.embedding::text as embedding" : ""}, a.email, a.phone, p.share_email, p.share_phone ${PROFILE_FROM}
        where p.event_id = $1 and a.id = $2 limit 1`,
      [eventId, attendeeId]
    );
    return rows[0] ? mapProfile(rows[0]) : null;
  }

  async findPeople(eventId: string, ids: string[]) {
    if (!ids.length) return [];
    const { rows } = await query<Pick<ProfileRow, "attendee_id" | "name" | "designation" | "domain" | "visible" | "linkedin_url" | "github_url" | "portfolio_url">>(
      `select a.id as attendee_id, a.name, p.designation, p.domain, p.visible, p.linkedin_url, p.github_url, p.portfolio_url ${PROFILE_FROM}
        where p.event_id = $1 and a.id = any($2::uuid[])`, [eventId, ids]);
    return rows.map((row) => ({
      id: row.attendee_id, name: row.name ?? "Participant", designation: row.designation, domain: row.domain,
      // Someone who hides their profile keeps their links to themselves too.
      links: linksOf(row.visible ? { linkedinUrl: row.linkedin_url, githubUrl: row.github_url, portfolioUrl: row.portfolio_url } : null),
    }));
  }

  async rosterLinks(attendeeId: string) {
    const { rows } = await query<Pick<ProfileRow, "linkedin_url" | "github_url" | "portfolio_url">>(
      `select linkedin_url, github_url, portfolio_url from registered_attendees where id = $1`, [attendeeId]);
    return { linkedinUrl: rows[0]?.linkedin_url ?? null, githubUrl: rows[0]?.github_url ?? null, portfolioUrl: rows[0]?.portfolio_url ?? null };
  }

  /**
   * Saves the profile and queues its embedding in one transaction, so a crash
   * cannot keep the change while losing the work that reflects it.
   */
  async saveProfile(input: ParticipantProfileInput): Promise<ParticipantProfile> {
    await transaction(async (client) => {
      const { rows: [updated] } = await client.query<{ profile_revision: string }>(
        `update event_participants set
           intent = $3, interests = $4,
           about_me = $5, designation = $6, domain = $7,
           self_description = $8, years_of_experience = $9,
           most_impressive_build = $10, visible = coalesce($11, visible),
           linkedin_url = $12, github_url = $13, portfolio_url = $14,
           share_email = coalesce($15, share_email), share_phone = coalesce($16, share_phone),
           embedding = null, profile_updated_at = now(), updated_at = now(), profile_revision = profile_revision + 1
         where event_id = $1 and attendee_id = $2 and revoked_at is null
         returning profile_revision`,
        [input.eventId, input.attendeeId, input.intent, input.interests,
          input.aboutMe, input.designation, input.domain, input.selfDescription ?? null,
          input.yearsOfExperience ?? null, input.mostImpressiveBuild, input.visible ?? null,
          input.linkedinUrl ?? null, input.githubUrl ?? null, input.portfolioUrl ?? null, input.shareEmail ?? null, input.sharePhone ?? null]
      );
      if (!updated) throw new Error("This attendee is not on the event roster");
      await matchingJobs.enqueue(input.eventId, input.attendeeId, "embed", { revision: Number(updated.profile_revision) }, client);
    });
    if (input.visible === false) {
      // Hidden profiles are not explained to others any more.
      await query(`delete from pair_explanations where event_id = $1 and candidate_id = $2`, [input.eventId, input.attendeeId]);
      await query(`delete from rerank_orders where event_id = $1 and $2::uuid = any(candidate_ids)`, [input.eventId, input.attendeeId]);
    }
    const saved = await this.findProfile(input.eventId, input.attendeeId);
    if (!saved) throw new Error("Could not load the saved profile");
    return saved;
  }

  async listCandidates(input: CandidateQuery & { viewerId: string }): Promise<ParticipantProfile[]> {
    const { rows } = await this.rankCandidates<ProfileRow>(
      `${PROFILE_COLUMNS}, case when p.embedding_model is not distinct from $6 then ${closeness("p.embedding", "$3::vector")} end as viewer_similarity`, input, input.viewerId);
    return rows.map(mapProfile);
  }

  async searchIds(input: CandidateQuery): Promise<string[]> {
    return (await this.rankCandidates<{ id: string }>("a.id", input, null)).rows.map((row) => row.id);
  }

  private rankCandidates<T extends pg.QueryResultRow>(columns: string, input: CandidateQuery, viewerId: string | null) {
    const vector = toVector(input.embedding ?? null);
    // Lexical retrieval only when there is no query vector to rank by.
    const tsQuery = vector ? null : lexicalTsQuery(input.terms ?? []);
    return query<T>(
      `select ${columns} ${PROFILE_FROM}
        where p.event_id = $1 and ($2::uuid is null or a.id <> $2::uuid and ${safety.notHidden("p.event_id", "$2::uuid", "a.id")}) and ${ELIGIBLE_CANDIDATE}
          and ($5::text is null or ${SEARCH_DOCUMENT} @@ to_tsquery('simple', $5))
          and ($7::text[] is null or p.intent = any($7::text[]))
        order by case when $8::text is not null and to_tsvector('simple', a.name) @@ to_tsquery('simple', $8) then 0 else 1 end,
                 case when $3::vector is not null and p.embedding is not null and p.embedding_model is not distinct from $6 then 0 else 1 end,
                 case when p.embedding_model is not distinct from $6 then p.embedding <=> $3::vector end nulls last,
                 case when $5::text is null then 0 else ts_rank(${SEARCH_DOCUMENT}, to_tsquery('simple', $5)) end desc,
                 a.name asc
        limit $4`,
      [input.eventId, viewerId, vector, Math.max(1, Math.min(100, input.limit ?? 50)),
        tsQuery, input.embeddingModel ?? null, input.welcomedIntents ?? null, nameTsQuery(input.terms ?? [])]
    );
  }

  async corpusRevision(eventId: string): Promise<number> {
    const { rows } = await query<{ corpus_revision: string }>(`select corpus_revision from events where id = $1`, [eventId]);
    return Number(rows[0]?.corpus_revision ?? 0);
  }

  async findCandidatesByIds(eventId: string, ids: string[], viewer: { viewerId: string; query?: number[] | null; model?: string | null }): Promise<ParticipantProfile[]> {
    if (!ids.length) return [];
    const { rows } = await query<ProfileRow>(
      `select ${PROFILE_COLUMNS},
              case when p.embedding_model is not distinct from me.embedding_model then ${closeness("p.embedding", "me.embedding")} end as viewer_similarity,
              case when p.embedding_model is not distinct from $5 then ${closeness("p.embedding", "$4::vector")} end as query_similarity
         ${PROFILE_FROM} left join event_participants me on me.event_id = p.event_id and me.attendee_id = $3
        where p.event_id = $1 and a.id = any($2::uuid[]) and a.id <> $3 and ${safety.notHidden("p.event_id", "$3::uuid", "a.id")} and ${ELIGIBLE_CANDIDATE}
        order by array_position($2::uuid[], a.id)`,
      [eventId, ids, viewer.viewerId, toVector(viewer.query ?? null), viewer.model ?? null]
    );
    return rows.map(mapProfile);
  }

  async setEmbeddingAt(eventId: string, attendeeId: string, embedding: number[], revision: number, model: string): Promise<boolean> {
    const { rowCount } = await query(
      `update event_participants set embedding = $3::vector, embedding_model = $5, updated_at = now()
        where event_id = $1 and attendee_id = $2 and profile_revision = $4`,
      [eventId, attendeeId, toVector(embedding), revision, model]
    );
    return (rowCount ?? 0) > 0;
  }

  async setEmbedding(eventId: string, attendeeId: string, embedding: number[], model: string): Promise<void> {
    await query(
      `update event_participants set embedding = $3::vector, embedding_model = $4, updated_at = now()
        where event_id = $1 and attendee_id = $2`,
      [eventId, attendeeId, toVector(embedding), model]
    );
  }

  async hasEventAccess(eventId: string, attendeeId: string): Promise<boolean> {
    const { rows } = await query<{ allowed: boolean }>(
      `select exists(
         select 1 from event_participants where event_id = $1 and attendee_id = $2 and revoked_at is null
       ) as allowed`,
      [eventId, attendeeId]
    );
    return rows[0]?.allowed ?? false;
  }
}

function mapProfile(row: ProfileRow): ParticipantProfile {
  const intent = Object.values(Intent).includes(row.intent as Intent)
    ? row.intent as Intent
    : Intent.NETWORKING;
  return {
    eventId: row.event_id,
    attendeeId: row.attendee_id,
    name: row.name ?? "Participant",
    email: row.email ?? null,
    phone: row.phone ?? null,
    designation: row.designation,
    domain: row.domain,
    aboutMe: row.about_me,
    selfDescription: row.self_description,
    yearsOfExperience: row.years_of_experience == null ? null : Number(row.years_of_experience),
    mostImpressiveBuild: row.most_impressive_build,
    intent,
    interests: Array.isArray(row.interests) ? row.interests : [],
    visible: row.visible,
    linkedinUrl: row.linkedin_url,
    githubUrl: row.github_url,
    portfolioUrl: row.portfolio_url,
    shareEmail: row.share_email ?? false,
    sharePhone: row.share_phone ?? false,
    profileComplete: Boolean(row.profile_updated_at),
    revision: row.profile_revision ?? 0,
    embeddingModel: row.embedding_model ?? null,
    profileRevision: row.profile_updated_at ? new Date(row.profile_updated_at).toISOString() : null,
    embedding: parseEmbedding(row.embedding ?? null),
    viewerSimilarity: row.viewer_similarity ?? null,
    querySimilarity: row.query_similarity ?? null,
  };
}

function toVector(vector: number[] | null): string | null {
  if (!vector?.length) return null;
  if (vector.length !== 768 || vector.some((value) => !Number.isFinite(value))) {
    throw new Error("Embedding must contain 768 finite values");
  }
  return `[${vector.join(",")}]`;
}

function parseEmbedding(value: string | null): number[] | null {
  if (!value || value.length < 2) return null;
  return value.slice(1, -1).split(",").map(Number).filter(Number.isFinite);
}
