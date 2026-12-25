"use client";

import { useState } from "react";
import PersonCard from "@/components/participant/PersonCard";
import type { PersonCardData } from "@/src/application/person-card";
import { intentLabel } from "@/src/domain/participant/intent";
import { LIMITS } from "@/src/domain/shared/validation";
import { searchEventParticipants } from "../../../../actions/match.actions";
import { requestParticipantIntro } from "../../../../actions/intro.actions";

export default function SearchForm({ eventSlug, viewerName, intents, domains }: { eventSlug: string; viewerName: string; intents: string[]; domains: string[] }) {
  const [query, setQuery] = useState("");
  const [intent, setIntent] = useState("");
  const [domain, setDomain] = useState("");
  const [results, setResults] = useState<PersonCardData[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState("");

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await searchEventParticipants(eventSlug, query, { intent: intent || null, domain: domain || null });
      setResults(response.results);
      setError(response.error ?? "");
      setSearched(response.error ? "" : query.trim());
    } catch {
      setError("Search did not work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section>
    <form onSubmit={search} role="search" className="search-form">
      <div className="search-row">
        <div className="field">
          <label htmlFor="search-query" className="visually-hidden">Describe who you are looking for</label>
          <input id="search-query" type="search" value={query} onChange={(event) => setQuery(event.target.value)} required
            maxLength={LIMITS.searchQuery} placeholder="A designer who likes climate" />
        </div>
        <button className="btn" disabled={busy} aria-busy={busy}>{busy ? "Searching…" : "Search"}</button>
      </div>
      <div className="search-row">
        <div className="field">
          <label htmlFor="search-intent">They are here for</label>
          <select id="search-intent" value={intent} onChange={(event) => setIntent(event.target.value)}>
            <option value="">Anything</option>
            {intents.map((value) => <option key={value} value={value}>{intentLabel(value)}</option>)}
          </select>
        </div>
        {domains.length > 0 && <div className="field">
          <label htmlFor="search-domain">They work in</label>
          <select id="search-domain" value={domain} onChange={(event) => setDomain(event.target.value)}>
            <option value="">Any field</option>
            {domains.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>}
      </div>
    </form>
    {error && <p role="alert" className="form-alert">{error}</p>}
    <p role="status" className="visually-hidden">{busy ? "Searching" : searched ? `${results.length} results for ${searched}` : ""}</p>
    {!busy && searched && !results.length && !error && <div className="empty-state">
      <h2>Nobody fits “{searched}” yet</h2>
      <p>Try fewer words, or a skill instead of a job title. More people appear as they save their profiles.</p>
    </div>}
    <div className="card-list">
      {results.map((person) => <PersonCard key={person.id} person={person} viewerName={viewerName} eventSlug={eventSlug} ask={requestParticipantIntro.bind(null, eventSlug)} />)}
    </div>
  </section>;
}
