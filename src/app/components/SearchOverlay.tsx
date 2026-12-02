import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import homeRowsJson from "../../data/home-rows.json";
import { loadSearchIndex, loadVisualIndex, matchHit, type HomeRows, type SearchHit, type VisualRow } from "@/lib/archive";
import { Tile } from "./Tile";
import { TileGrid } from "./TileGrid";

const home = homeRowsJson as HomeRows;

export function SearchOverlay() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [visual, setVisual] = useState<VisualRow[] | null>(null);
  const [index, setIndex] = useState<SearchHit[] | null>(null);
  const ready = q.trim().length >= 2;

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    loadVisualIndex().then((rows) => {
      if (alive) setVisual(rows);
    });
    loadSearchIndex()
      .then((rows) => {
        if (alive) setIndex(rows);
      })
      .catch(() => {
        if (alive) setIndex([]);
      });
    return () => {
      alive = false;
    };
  }, [ready]);

  const imageHits = useMemo(() => {
    if (!visual || !ready) return [];
    const needle = q.trim().toLowerCase();
    return visual
      .filter((row) => `${row.t} ${row.y ?? ""} ${row.m} ${row.w ?? ""}`.toLowerCase().includes(needle))
      .slice(0, 24);
  }, [visual, q, ready]);

  const groups = useMemo(() => {
    if (!index || !ready) return [];
    const shown = new Set(imageHits.map((row) => row.id));
    const hits = index.filter((row) => !shown.has(row.id) && matchHit(row, q));
    const map = new Map<string, SearchHit[]>();
    for (const hit of hits) {
      const key = hit.domain || "UNCLASSIFIED";
      const list = map.get(key) ?? [];
      if (list.length < 8) list.push(hit);
      map.set(key, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [index, q, ready, imageHits]);

  const covers = (home.covers ?? []).filter((cover) => cover.hash && cover.kind).slice(0, 6);

  return (
    <div className="search" role="dialog" aria-label="Search">
      <button type="button" className="label search__close" onClick={() => nav(-1)}>
        CLOSE
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        <input
          type="search"
          value={q}
          autoFocus
          placeholder="SEARCH"
          aria-label="Search"
          onChange={(e) => {
            const next = e.target.value;
            setParams(next.trim() ? { q: next } : {}, { replace: true });
          }}
        />
      </form>
      {!ready ? (
        <div className="search__block">
          <p className="label label--ink">WORKS</p>
          <div style={{ marginTop: 12 }}>
            <TileGrid>
              {covers.map((cover, i) => (
                <Tile
                  key={cover.slug}
                  id={cover.slug}
                  title={cover.label}
                  sub={cover.years}
                  hash={cover.hash ?? undefined}
                  kind={cover.kind ?? "photo"}
                  to={`/work/${cover.slug}`}
                  year={cover.year}
                  priority={i < 4}
                />
              ))}
            </TileGrid>
          </div>
        </div>
      ) : (
        <>
          {!visual ? <p className="label search__block">LOADING</p> : null}
          {imageHits.length ? (
            <div className="search__block">
              <TileGrid>
                {imageHits.map((row, i) => (
                  <Tile key={row.id} id={row.id} title={row.t} year={row.y} sub={row.m} hash={row.h} kind={row.k} priority={i < 4} />
                ))}
              </TileGrid>
            </div>
          ) : null}
          {visual && !imageHits.length && groups.length === 0 ? <p className="label search__block">NO RESULTS</p> : null}
          {groups.map(([medium, rows]) => (
            <section key={medium} className="search__block">
              <h2 className="label label--ink">{medium}</h2>
              {rows.map((hit) => (
                <Link key={hit.id} to={`/record/${hit.id}`} className="list-row list-row--plain">
                  <span className="label list-row__text">
                    {hit.title} · {hit.year ?? "—"} · {hit.status}
                  </span>
                </Link>
              ))}
              <Link className="label search__see" to={`/archive?q=${encodeURIComponent(q.trim())}`}>
                SEE ALL
              </Link>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
