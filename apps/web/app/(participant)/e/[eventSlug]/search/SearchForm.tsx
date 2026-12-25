"use client";

import { useState } from "react";
import PersonCard from "@/components/participant/PersonCard";
import type { PersonCardData } from "@/src/application/person-card";
import { SEARCH_EXAMPLES } from "@/src/domain/participant/profile-questions";
import { LIMITS } from "@/src/domain/shared/validation";
import { searchEventParticipants } from "../../../../actions/match.actions";
import { requestParticipantIntro } from "../../../../actions/intro.actions";

export default function SearchForm({ eventSlug }: { eventSlug: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PersonCardData[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState("");

  async function search(text: string) {
    if (busy) return;
    setQuery(text);
    setBusy(true);
    setError("");
    try {
      const response = await searchEventParticipants(eventSlug, text);
      setResults(response.results);
      setError(response.error ?? "");
      setSearched(response.error ? "" : text.trim());
    } catch {
      setError("Search did not work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section>
    <form onSubmit={(event) => { event.preventDefault(); search(query); }} role="search" className="search-form">
      <div className="search-row">
        <div className="field">
          <label htmlFor="search-query" className="visually-hidden">Describe who you are looking for</label>
          <input id="search-query" type="search" value={query} onChange={(event) => setQuery(event.target.value)} required
            maxLength={LIMITS.searchQuery} placeholder="A designer who likes climate" />
        </div>
        <button className="btn" disabled={busy} aria-busy={busy}>{busy ? "Searching…" : "Search"}</button>
      </div>
      <div className="examples">
        <span>Try</span>
        {SEARCH_EXAMPLES.map((example) => <button key={example} type="button" className="choice" disabled={busy} onClick={() => search(example)}>{example}</button>)}
      </div>
    </form>
    {error && <p role="alert" className="form-alert">{error}</p>}
    <p role="status" className={searched && !busy && results.length ? "result-count" : "visually-hidden"}>
      {busy ? "Searching" : searched ? <><strong>{results.length} {results.length === 1 ? "person" : "people"}</strong> for “{searched}”</> : ""}
    </p>
    {!busy && searched && !results.length && !error && <div className="empty-state">
      <h2>Nobody fits “{searched}” yet</h2>
      <p>Try fewer words, or a skill instead of a job title. More people appear as they join.</p>
    </div>}
    <div className="card-list">
      {results.map((person) => <PersonCard key={person.id} person={person} eventSlug={eventSlug} ask={requestParticipantIntro.bind(null, eventSlug)} />)}
    </div>
  </section>;
}
