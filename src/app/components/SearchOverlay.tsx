import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import home from "@/data/home.generated.json";
import { loadVisualIndex, loadWorksIndex, type VisualRow, type WorkSummary } from "@/lib/archive";
import { loadTextDecades, TEXT_DECADES, type TextRow } from "@/lib/archive-query";
import { asTile } from "@/lib/work";
import { Tile } from "./Tile";

const MIN = 2;
const TILE_CAP = 48;
const TEXT_CAP = 36;

function needle(q: string) {
  return q.trim().toLowerCase();
}

function hay(...parts: (string | null | undefined)[]) {
  return parts.map((p) => (p ?? "").toLowerCase()).join(" ");
}

function workScore(w: WorkSummary, q: string) {
  const n = needle(q);
  const name = w.name.toLowerCase();
  const slug = w.slug.toLowerCase();
  if (slug === n || name === n) return 0;
  if (name.startsWith(n) || slug.startsWith(n)) return 1;
  const tokens = slug.split("-");
  if (tokens.includes(n) || name.split(/[\s×]+/).some((t) => t === n)) return 2;
  if (name.includes(n) || slug.includes(n)) return 3;
  return 99;
}

export function SearchOverlay() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const qParam = params.get("q") ?? "";
  const [draft, setDraft] = useState(qParam);
  const [medium, setMedium] = useState("");
  const [year, setYear] = useState("");
  const [visual, setVisual] = useState<VisualRow[] | null>(null);
  const [works, setWorks] = useState<WorkSummary[]>([]);
  const [text, setText] = useState<TextRow[] | null>(null);

  const q = draft.trim();
  const live = q.length >= MIN;

  useEffect(() => {
    setDraft(qParam);
  }, [qParam]);

  useEffect(() => {
    let alive = true;
    loadVisualIndex().then((rows) => {
      if (alive) setVisual(rows);
    });
    loadWorksIndex().then((rows) => {
      if (alive) setWorks(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!live) return;
    let alive = true;
    loadTextDecades([...TEXT_DECADES]).then((rows) => {
      if (alive) setText(rows);
    });
    return () => {
      alive = false;
    };
  }, [live]);

  function close() {
    if (window.history.length > 1) nav(-1);
    else nav("/");
  }

  function commit(next: string) {
    const sp = new URLSearchParams(params);
    const v = next.trim();
    if (v.length >= MIN) sp.set("q", v);
    else sp.delete("q");
    setParams(sp, { replace: true });
  }

  const workHits = useMemo(() => {
    if (!live) return [];
    return works
      .map((w) => ({ w, score: workScore(w, q) }))
      .filter((x) => x.score < 99)
      .sort((a, b) => a.score - b.score || a.w.name.localeCompare(b.w.name))
      .map((x) => x.w);
  }, [live, q, works]);

  const imageHits = useMemo(() => {
    if (!live || !visual) return [];
    const n = needle(q);
    return visual
      .filter((row) => {
        if (medium && row.m !== medium) return false;
        if (year && row.y !== year) return false;
        return hay(row.t, row.w, row.m, row.src, row.y).includes(n);
      })
      .slice(0, TILE_CAP);
  }, [live, visual, q, medium, year]);

  const textHits = useMemo(() => {
    if (!live || !text) return [];
    const n = needle(q);
    const seen = new Set(imageHits.map((r) => r.id));
    const rows = text.filter((row) => {
      if (seen.has(row.id)) return false;
      if (medium && row.m !== medium) return false;
      if (year && row.y !== year) return false;
      return hay(row.t, row.w, row.m, row.ty, row.src, row.y).includes(n);
    });
    return rows.slice(0, TEXT_CAP);
  }, [live, text, q, medium, year, imageHits]);

  const textGroups = useMemo(() => {
    const map = new Map<string, TextRow[]>();
    for (const row of textHits) {
      const key = row.m || "other";
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [textHits]);

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const r of imageHits) if (r.y) set.add(r.y);
    for (const r of textHits) if (r.y) set.add(r.y);
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [imageHits, textHits]);

  const mediums = useMemo(() => {
    const set = new Set<string>();
    for (const r of imageHits) if (r.m) set.add(r.m);
    for (const r of textHits) if (r.m) set.add(r.m);
    return [...set].sort();
  }, [imageHits, textHits]);

  const filteredWorks = useMemo(() => {
    if (!medium && !year) return workHits;
    return workHits.filter((w) => {
      if (year && w.years && w.years[0] !== year && w.years[1] !== year) return false;
      if (medium && w.domains) {
        const has = Object.keys(w.domains).some((d) => d.toLowerCase() === medium);
        if (!has) return false;
      }
      return true;
    });
  }, [workHits, medium, year]);

  const workCover = useMemo(() => {
    const map = new Map<string, VisualRow>();
    if (!visual) return map;
    for (const w of works) {
      const id = w.covers?.[0];
      if (id) {
        const row = visual.find((v) => v.id === id);
        if (row) map.set(w.slug, row);
      }
    }
    return map;
  }, [visual, works]);

  const empty = !live;
  const noHits = live && !filteredWorks.length && !imageHits.length && text && !textHits.length;

  return (
    <div className="search fade-in" role="dialog" aria-modal="true" aria-label="Search the archive">
      <button type="button" className="search__close" onClick={close}>
        Close
      </button>
      <h1 className="search__h">Search</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commit(draft);
        }}
      >
        <input
          type="search"
          value={draft}
          autoFocus
          placeholder="Work, title, year"
          onChange={(e) => {
            setDraft(e.target.value);
            commit(e.target.value);
          }}
          aria-label="Search query"
        />
      </form>
      <p className="meta" style={{ marginTop: 16 }}>
        {empty ? "Type at least two letters" : `${filteredWorks.length} works · ${imageHits.length} images`}
        {live && !text ? " · loading index" : ""}
      </p>

      {live && (mediums.length || years.length) ? (
        <div className="search__filters">
          <div className="search__chips">
            <button type="button" className={!medium ? "is-on" : ""} onClick={() => setMedium("")}>
              All mediums
            </button>
            {mediums.map((m) => (
              <button key={m} type="button" className={medium === m ? "is-on" : ""} onClick={() => setMedium(m)}>
                {m}
              </button>
            ))}
          </div>
          {years.length ? (
            <label className="search__year">
              Year
              <select value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">All</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}

      {empty ? (
        <>
          <section className="search__suggest" aria-label="Suggested works">
            <h2 className="meta meta-ink">Works</h2>
            <div className="search__suggest-grid">
              {home.works.slice(0, 8).map((w) => (
                <Link key={w.slug} to={`/work/${w.slug}`} className="search__suggest-card">
                  <Tile tile={{ ...w.cover, f: "contain" }} to={false} />
                  <span className="search__suggest-name">{w.name}</span>
                </Link>
              ))}
            </div>
          </section>
          <section className="search__suggest" aria-label="Suggested threads">
            <h2 className="meta meta-ink">Threads</h2>
            <div className="search__suggest-grid">
              {home.threads.map((th) => {
                const cover = th.covers.find((c) => c?.i) ?? th.covers[0];
                return (
                  <Link key={th.slug} to={`/thread/${th.slug}`} className="search__suggest-card">
                    {cover ? <Tile tile={{ ...cover, f: "cover" }} to={false} /> : null}
                    <span className="meta">Thread {String(th.number).padStart(2, "0")}</span>
                    <span className="search__suggest-name">{th.name}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        </>
      ) : null}

      {live ? (
        <>
          {filteredWorks.length ? (
            <section className="search__block" aria-label="Works">
              <h2 className="meta meta-ink">Works</h2>
              <div className="search__suggest-grid">
                {filteredWorks.slice(0, 12).map((w) => {
                  const cover = workCover.get(w.slug);
                  return (
                    <Link key={w.slug} to={`/work/${w.slug}`} className="search__suggest-card">
                      {cover ? <Tile tile={asTile(cover)} to={false} /> : <span className="work-index__blank" />}
                      <span className="search__suggest-name">{w.name}</span>
                      <span className="meta">
                        {w.years?.[0]}
                        {w.years?.[1] && w.years[1] !== w.years[0] ? `–${w.years[1]}` : ""}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}

          {imageHits.length ? (
            <section className="search__block" aria-label="Images">
              <h2 className="meta meta-ink">Images</h2>
              <div className="wall">
                {imageHits.map((row) => (
                  <Tile key={row.id} tile={asTile(row)} />
                ))}
              </div>
            </section>
          ) : null}

          {textGroups.map(([m, rows]) => (
            <section key={m} className="search__block" aria-label={m}>
              <h2 className="meta meta-ink">{m}</h2>
              <div className="search__rows">
                {rows.map((row) => (
                  <Link key={row.id} to={`/record/${row.id}`} className="search__row">
                    <span className="search__row-title">{row.t}</span>
                    <span className="meta">{row.y ?? "—"}</span>
                    <span className="meta">{row.ty}</span>
                  </Link>
                ))}
              </div>
            </section>
          ))}

          {noHits ? <p className="meta">No records match this query.</p> : null}
        </>
      ) : null}
    </div>
  );
}
