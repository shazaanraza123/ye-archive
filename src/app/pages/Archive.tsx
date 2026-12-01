import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import home from "@/data/home.generated.json";
import { loadVisualIndex, loadWorksIndex, type VisualRow, type WorkSummary } from "@/lib/archive";
import {
  BATCH,
  archiveSearch,
  decadesForQuery,
  filterRows,
  hasFilters,
  loadTextDecades,
  parseArchiveParams,
  readScroll,
  readShown,
  writeLastArchive,
  writeScroll,
  writeShown,
  type ArchiveQuery,
  type TextRow,
} from "@/lib/archive-query";
import { ArchiveFilters } from "../components/ArchiveFilters";
import { ArchiveIndex } from "../components/ArchiveIndex";
import { Tile } from "../components/Tile";

type PersonOpt = { slug: string; display_name: string; record_count: number; record_ids?: string[] };

function yearsOf(rows: { y: string | null }[]): string[] {
  return [...new Set(rows.map((r) => r.y).filter((y): y is string => Boolean(y)))].sort();
}

export function ArchivePage() {
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parseArchiveParams(params), [params]);
  const key = archiveSearch(query);
  const [visual, setVisual] = useState<VisualRow[] | null>(null);
  const [text, setText] = useState<TextRow[] | null>(null);
  const [works, setWorks] = useState<WorkSummary[]>([]);
  const [people, setPeople] = useState<PersonOpt[] | null>(null);
  const [shown, setShown] = useState(() => readShown(key));
  const [sheet, setSheet] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const restored = useRef(false);

  useEffect(() => {
    writeLastArchive(key);
  }, [key]);

  useEffect(() => {
    restored.current = false;
  }, [key]);

  useEffect(() => {
    function persist() {
      if (window.scrollY > 0) writeScroll(key, window.scrollY);
    }
    function onClick(e: MouseEvent) {
      const t = e.target as HTMLElement | null;
      if (t?.closest("a[href^='/record/']")) persist();
    }
    window.addEventListener("pagehide", persist);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pagehide", persist);
      document.removeEventListener("click", onClick, true);
    };
  }, [key]);

  useEffect(() => {
    let alive = true;
    loadVisualIndex().then((rows) => {
      if (alive) setVisual(rows);
    });
    loadWorksIndex().then((rows) => {
      if (alive) setWorks(rows);
    });
    fetch("/idx/people.json")
      .then((r) => (r.ok ? r.json() : { people: [] }))
      .then((data: { people: PersonOpt[] }) => {
        if (alive) setPeople(data.people ?? []);
      })
      .catch(() => {
        if (alive) setPeople([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const needText = query.mode === "index" || hasFilters(query);
  const decadeKey = decadesForQuery(query).join(",");

  useEffect(() => {
    if (!needText) {
      setText(null);
      return;
    }
    let alive = true;
    const decades = decadeKey.split(",");
    loadTextDecades(decades).then((rows) => {
      if (alive) setText(rows);
    });
    return () => {
      alive = false;
    };
  }, [needText, decadeKey]);

  const peopleReady = !query.p || people !== null;
  const personIds = useMemo(() => {
    if (!query.p) return null;
    if (!people) return null;
    const person = people.find((p) => p.slug === query.p);
    return new Set(person?.record_ids ?? []);
  }, [query.p, people]);

  const imageRows = useMemo(
    () => (visual && peopleReady ? filterRows(visual, query, personIds) : []),
    [visual, query, personIds, peopleReady],
  );
  const indexRows = useMemo(
    () => (text && peopleReady ? filterRows(text, query, personIds) : []),
    [text, query, personIds, peopleReady],
  );

  const filtered = hasFilters(query);
  const imageCount = visual && peopleReady ? imageRows.length : filtered ? null : home.with_images;
  const indexCount = text && peopleReady ? indexRows.length : filtered ? null : home.records;

  useEffect(() => {
    setShown(readShown(key));
  }, [key]);

  useEffect(() => {
    writeShown(key, shown);
  }, [key, shown]);

  useEffect(() => {
    if (!sheet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sheet]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || query.mode !== "images") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown((n) => Math.min(n + BATCH, imageRows.length || n + BATCH));
        }
      },
      { rootMargin: "900px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [query.mode, imageRows.length]);

  function applyParams(merged: ArchiveQuery) {
    const search = archiveSearch(merged);
    setParams(search ? new URLSearchParams(search.slice(1)) : new URLSearchParams(), { replace: true });
    setShown(BATCH);
    restored.current = true;
    window.scrollTo(0, 0);
    writeScroll(search, 0);
  }

  function patch(next: Partial<ArchiveQuery>) {
    applyParams({ ...query, ...next });
  }

  function clear() {
    applyParams({ ...query, m: "", w: "", y: "", decade: "", s: "", p: "", src: "", q: "" });
  }

  const sources = home.sources;
  const years = useMemo(
    () => (visual ? yearsOf(text ?? visual) : []),
    [visual, text],
  );
  const workNames = useMemo(
    () => Object.fromEntries(works.map((w) => [w.slug, w.name])),
    [works],
  );

  const emptyImages = query.mode === "images" && visual && peopleReady && imageRows.length === 0;
  const emptyIndex = query.mode === "index" && text && peopleReady && indexRows.length === 0;
  const visible = imageRows.slice(0, shown);
  const seeIndex = emptyImages && text && (indexCount ?? 0) > 0;
  const contentReady =
    query.mode === "images" ? Boolean(visual && peopleReady && (visible.length > 0 || emptyImages)) : Boolean(text && peopleReady);

  useEffect(() => {
    if (!contentReady || restored.current) return;
    const y = readScroll(key);
    if (y == null || y === 0) return;
    restored.current = true;
    const go = () => window.scrollTo(0, y);
    go();
    requestAnimationFrame(go);
    const t = window.setTimeout(go, 50);
    return () => window.clearTimeout(t);
  }, [contentReady, key, visible.length]);

  return (
    <main className="arch">
      <ArchiveFilters
        query={query}
        years={years}
        works={works}
        people={people ?? []}
        sources={sources}
        imageCount={imageCount}
        indexCount={indexCount}
        onChange={patch}
        onClear={clear}
        sheet={sheet}
        onOpenSheet={() => setSheet(true)}
        onCloseSheet={() => setSheet(false)}
      />
      {query.mode === "images" ? (
        !visual || !peopleReady ? (
          <p className="meta arch-empty">Loading…</p>
        ) : emptyImages ? (
          <div className="arch-empty">
            <p className="meta meta-ink">No records match</p>
            <button type="button" onClick={clear}>
              Clear filters
            </button>
            {seeIndex ? (
              <Link to={`/archive${archiveSearch({ ...query, mode: "index" })}`}>
                See {indexCount!.toLocaleString()} in Index
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            <section className="wall" aria-label="Archive images">
              {visible.map((row) => (
                <Tile
                  key={row.id}
                  tile={{
                    id: row.id,
                    t: row.t,
                    y: row.y,
                    m: row.m,
                    i: row.i,
                    f: row.f ?? "contain",
                    bg: row.bg,
                    src: row.src,
                    w: row.w,
                  }}
                />
              ))}
            </section>
            {shown < imageRows.length ? <div ref={sentinel} className="arch-sentinel" /> : null}
          </>
        )
      ) : text && peopleReady ? (
        emptyIndex ? (
          <div className="arch-empty">
            <p className="meta meta-ink">No records match</p>
            <button type="button" onClick={clear}>
              Clear filters
            </button>
          </div>
        ) : (
          <ArchiveIndex rows={indexRows} workNames={workNames} />
        )
      ) : (
        <p className="meta arch-empty">Loading index…</p>
      )}
    </main>
  );
}
