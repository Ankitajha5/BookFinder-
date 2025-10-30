import React, { useState, useEffect, useRef } from "react";
import "./App.css";

function buildCoverUrl(doc, size = "M") {
    if (doc.cover_i) return `https://covers.openlibrary.org/b/id/${doc.cover_i}-${size}.jpg`;
    if (doc.isbn && doc.isbn.length) return `https://covers.openlibrary.org/b/isbn/${doc.isbn[0]}-${size}.jpg`;
    return null;
}

export default function App() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [numFound, setNumFound] = useState(0);
  const [authorFilter, setAuthorFilter] = useState("");
  const [sortBy, setSortBy] = useState("relevance");
  const controllerRef = useRef(null);

  useEffect(() => {
    // reset when query cleared
    if (!query) {
      setResults([]);
      setNumFound(0);
      setPage(1);
    }
  }, [query]);

  async function fetchBooks(q, p = 1) {
    if (!q) return;
    if (controllerRef.current) controllerRef.current.abort();
    controllerRef.current = new AbortController();

    setLoading(true);
    setError(null);

    const url = `https://openlibrary.org/search.json?title=${encodeURIComponent(q)}&page=${p}`;
    try {
      const res = await fetch(url, { signal: controllerRef.current.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      let docs = json.docs || [];
      // Apply author filter if present
      if (authorFilter.trim()) {
        const af = authorFilter.toLowerCase();
        docs = docs.filter(d => (d.author_name || []).some(a => a.toLowerCase().includes(af)));
      }
      // Simple sort options
      if (sortBy === "year_asc") docs.sort((a,b) => (a.first_publish_year||0) - (b.first_publish_year||0));
      else if (sortBy === "year_desc") docs.sort((a,b) => (b.first_publish_year||0) - (a.first_publish_year||0));
      // update state
      setResults(docs);
      setNumFound(json.numFound || 0);
      setPage(p);
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }

  function onSearch(e) {
    e && e.preventDefault();
    if (!query.trim()) return;
    fetchBooks(query.trim(), 1);
  }

  function nextPage() {
    if (page * 100 >= numFound) return; // API returns 100 results per page
    const next = page + 1;
    fetchBooks(query, next);
  }
  function prevPage() {
    if (page <= 1) return;
    const prev = page - 1;
    fetchBooks(query, prev);
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Book Finder</h1>
        <p className="subtitle">Search books by title — for Alex the college student: quick covers, authors, years, and filtering.</p>
      </header>

      <form className="search-row" onSubmit={onSearch}>
        <input
          aria-label="Search by title"
          className="search-input"
          value={query}
          placeholder="Enter book title (e.g. Algorithms, Pride and Prejudice)"
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="btn" disabled={loading || !query.trim()}>Search</button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => { setQuery(""); setResults([]); setNumFound(0); setAuthorFilter(""); setPage(1); }}
        >
          Clear
        </button>
      </form>

      <div className="controls">
        <label>
          Filter author:
          <input
            className="small-input"
            value={authorFilter}
            placeholder="Author name"
            onChange={(e) => setAuthorFilter(e.target.value)}
            onBlur={() => { if (query) fetchBooks(query, 1); }}
          />
        </label>

        <label>
          Sort:
          <select value={sortBy} onChange={(e) => { setSortBy(e.target.value); if (query) fetchBooks(query, 1); }}>
            <option value="relevance">Best match</option>
            <option value="year_desc">Newest first</option>
            <option value="year_asc">Oldest first</option>
          </select>
        </label>
      </div>

      <div className="status-row">
        {loading && <span>Loading…</span>}
        {error && <span className="error">Error: {error}</span>}
        {!loading && !error && numFound > 0 && (
          <span>{numFound.toLocaleString()} results — page {page}</span>
        )}
      </div>

      <main className="results-grid">
        {results.length === 0 && !loading && <div className="empty">No results — try another title.</div>}
        {results.map((doc) => (
          <article key={doc.key} className="book-card">
            <div className="cover">
              {buildCoverUrl(doc) ? (
                // eslint-disable-next-line jsx-a11y/img-redundant-alt
                <img src={buildCoverUrl(doc)} alt={`${doc.title} cover`} />
              ) : (
                <div className="no-cover">No cover</div>
              )}
            </div>
            <div className="meta">
              <h3 className="title">{doc.title}</h3>
              {doc.author_name && <p className="authors">{doc.author_name.join(", ")}</p>}
              {doc.first_publish_year && <p className="year">First published: {doc.first_publish_year}</p>}
              {doc.subject && <p className="subjects">{(doc.subject.slice(0,4) || []).join(" • ")}</p>}
              <a
                className="openlink"
                href={`https://openlibrary.org${doc.key}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open on Open Library
              </a>
            </div>
          </article>
        ))}
      </main>

      {numFound > 0 && (
        <footer className="pager">
          <button className="btn" onClick={prevPage} disabled={page <= 1 || loading}>Prev</button>
          <span>Page {page}</span>
          <button className="btn" onClick={nextPage} disabled={loading || page * 100 >= numFound}>Next</button>
        </footer>
      )}
    </div>
  );
}
