import { profileText, type ParticipantProfile } from "../participant/participant.entity";
import { cosineSimilarity } from "./scorers/scorer";

/**
 * What a search means. The query decides who is relevant; the searcher's own
 * profile decides who is compatible. The two are scored separately and then
 * combined, so the same query ranks differently for different people.
 */

/** Share of the final search score that comes from the query; the rest is personal compatibility. */
export const QUERY_WEIGHT = 0.6;

const MAX_TERMS = 12;
const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from", "has", "have", "i", "in", "into", "is", "it",
  "looking", "me", "my", "of", "on", "or", "people", "person", "someone", "somebody", "the", "their", "they", "to",
  "want", "who", "with", "working", "works", "someone's", "interested", "like", "find", "need", "about",
]);

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Meaningful lowercase words from a query, used for lexical retrieval and relevance. */
export function queryTerms(query: string): string[] {
  const words = wordsOf(query);
  return [...new Set(words.filter((word) => word.length > 1 && !STOPWORDS.has(word)))].slice(0, MAX_TERMS);
}

/**
 * The part of a word its other forms start with, so "robots" finds "robot"
 * and "hiring" finds "hire". English endings only, and never below three letters.
 */
export function wordStem(word: string): string {
  const stem = word.replace(/(?:ies|ing|ers|er|es|s|y)$/, "");
  return word.endsWith("ss") || stem.length < 3 ? word : stem;
}

/** Fraction of query terms that start a word of the candidate's profile (0–1). */
export function lexicalRelevance(terms: string[], profile: ParticipantProfile): number {
  if (!terms.length) return 0;
  const words = wordsOf(`${profile.name}\n${profileText(profile)}`);
  const found = terms.filter((term) => words.some((word) => word.startsWith(wordStem(term))));
  return found.length / terms.length;
}

/**
 * How well a candidate answers the query. Someone asked for by name is always
 * a full answer; otherwise by meaning when both vectors exist, else by words.
 */
export function queryRelevance(terms: string[], queryEmbedding: number[] | null, profile: ParticipantProfile, queryModel?: string): number {
  const name = new Set(wordsOf(profile.name));
  if (terms.length && terms.every((term) => name.has(term))) return 1;
  const comparable = queryModel === undefined || profile.embeddingModel === undefined || profile.embeddingModel === queryModel;
  const semantic = profile.querySimilarity ?? (comparable ? cosineSimilarity(queryEmbedding, profile.embedding) : 0);
  return semantic > 0 ? semantic : lexicalRelevance(terms, profile);
}

/** Final search score (0–100) from query relevance (0–1) and personal compatibility (0–100). */
export function searchScore(relevance: number, personal: number): number {
  return Math.round(QUERY_WEIGHT * relevance * 100 + (1 - QUERY_WEIGHT) * personal);
}

/** Postgres to_tsquery text matching any term as a prefix; terms are already letters and digits only. */
export function lexicalTsQuery(terms: string[]): string | null {
  const safe = terms.map((term) => term.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  return safe.length ? safe.map((term) => `${wordStem(term)}:*`).join(" | ") : null;
}

/** The same, for whole words of a name: “rose” finds Rose, not everyone in Roseville. */
export function nameTsQuery(terms: string[]): string | null {
  const safe = terms.map((term) => term.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  return safe.length ? safe.join(" | ") : null;
}
