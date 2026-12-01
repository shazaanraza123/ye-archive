import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { loadVisualIndex, loadWorksIndex, type VisualRow, type WorkSummary } from "@/lib/archive";
import { asTile, formatYears, sortWorks } from "@/lib/work";
import { Tile } from "../components/Tile";

export function WorkIndexPage() {
  const [params, setParams] = useSearchParams();
  const sort = params.get("sort") === "size" ? "size" : "chrono";
  const [works, setWorks] = useState<WorkSummary[] | null>(null);
  const [visual, setVisual] = useState<VisualRow[] | null>(null);

  useEffect(() => {
    let alive = true;
    loadWorksIndex().then((rows) => {
      if (alive) setWorks(rows);
    });
    loadVisualIndex().then((rows) => {
      if (alive) setVisual(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  const ordered = useMemo(() => sortWorks(works ?? [], sort), [works, sort]);
  const byId = useMemo(() => new Map((visual ?? []).map((v) => [v.id, v])), [visual]);

  function setSort(next: "chrono" | "size") {
    const sp = new URLSearchParams(params);
    if (next === "chrono") sp.delete("sort");
    else sp.set("sort", "size");
    setParams(sp, { replace: true });
  }

  return (
    <main className="work-index">
      <header className="work-index__head">
        <h1 className="work-index__h">Work</h1>
        <div className="work-index__sort" role="group" aria-label="Sort works">
          <button type="button" className={sort === "chrono" ? "is-on" : ""} onClick={() => setSort("chrono")}>
            Chronological
          </button>
          <button type="button" className={sort === "size" ? "is-on" : ""} onClick={() => setSort("size")}>
            Size
          </button>
        </div>
      </header>
      {!works ? (
        <p className="meta" style={{ padding: "16px" }}>
          Loading…
        </p>
      ) : (
        <section className="work-index__grid" aria-label="Works">
          {ordered.map((w) => {
            const coverId = w.covers?.[0];
            const cover = coverId ? byId.get(coverId) : undefined;
            const years = formatYears(w.years);
            return (
              <Link key={w.slug} to={`/work/${w.slug}`} className="work-index__card">
                {cover ? (
                  <Tile tile={asTile(cover)} to={false} />
                ) : (
                  <span className="work-index__blank" aria-hidden="true" />
                )}
                <span className="work-index__name">{w.name}</span>
                <span className="meta">
                  {years}
                  {w.count != null ? ` · ${w.count.toLocaleString()}` : ""}
                </span>
              </Link>
            );
          })}
        </section>
      )}
    </main>
  );
}
