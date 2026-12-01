import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import {
  loadVisualIndex,
  loadWorkDetail,
  loadWorksIndex,
  type VisualRow,
  type WorkDetail,
  type WorkSummary,
} from "@/lib/archive";
import { loadTextDecades, type TextRow } from "@/lib/archive-query";
import { threadsForWork } from "@/lib/threads";
import { asTile, formatYears, mediumOrder, pickMosaic } from "@/lib/work";
import { Tile } from "../components/Tile";

const MUSIC_ROWS = 12;
const IMAGE_ROW_CAP = 24;

function decadesForWork(years: [string, string] | undefined): string[] {
  if (!years?.length) return ["undated"];
  const a = parseInt(years[0], 10);
  const b = parseInt(years[1], 10);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return ["undated"];
  const out = new Set<string>();
  for (let y = Math.min(a, b); y <= Math.max(a, b); y++) {
    out.add(`${Math.floor(y / 10) * 10}s`);
  }
  return [...out];
}

export function WorkSlug() {
  const { slug = "" } = useParams();
  const [work, setWork] = useState<WorkDetail | null | undefined>(undefined);
  const [visual, setVisual] = useState<VisualRow[] | null>(null);
  const [works, setWorks] = useState<WorkSummary[]>([]);
  const [musicText, setMusicText] = useState<TextRow[] | null>(null);

  useEffect(() => {
    let alive = true;
    setWork(undefined);
    setMusicText(null);
    loadWorkDetail(slug).then((row) => {
      if (alive) setWork(row);
    });
    loadVisualIndex().then((rows) => {
      if (alive) setVisual(rows);
    });
    loadWorksIndex().then((rows) => {
      if (alive) setWorks(rows);
    });
    return () => {
      alive = false;
    };
  }, [slug]);

  const hasMusic = (work?.domains?.MUSIC ?? 0) > 0;

  useEffect(() => {
    if (!work || !hasMusic) return;
    let alive = true;
    loadTextDecades(decadesForWork(work.years)).then((rows) => {
      if (alive) setMusicText(rows);
    });
    return () => {
      alive = false;
    };
  }, [work, hasMusic]);

  const pool = useMemo(
    () => (visual && work ? visual.filter((v) => v.w === work.slug && v.i) : []),
    [visual, work],
  );

  const mosaic = useMemo(
    () => (visual && work ? pickMosaic(visual, work.slug, work.covers ?? []) : []),
    [visual, work],
  );

  const mediums = useMemo(() => mediumOrder(work?.domains), [work]);
  const threads = useMemo(
    () => (work ? threadsForWork(work.slug, work.ids) : []),
    [work],
  );
  const children = useMemo(
    () => works.filter((w) => w.parent === slug),
    [works, slug],
  );
  const parent = work?.parent ? works.find((w) => w.slug === work.parent) : undefined;

  const musicRows = useMemo(() => {
    if (!work) return [];
    const fromText = (musicText ?? []).filter((r) => r.w === work.slug && r.m === "music");
    if (fromText.length) return fromText.slice(0, MUSIC_ROWS);
    return pool.filter((v) => v.m === "music").slice(0, MUSIC_ROWS);
  }, [musicText, pool, work]);

  if (work === undefined) {
    return (
      <main className="work-page">
        <p className="meta">Loading…</p>
      </main>
    );
  }

  if (!work) {
    return (
      <main className="work-page">
        <p className="meta">No work uses that name.</p>
        <Link to="/work" className="meta">
          ← Work
        </Link>
      </main>
    );
  }

  const years = formatYears(work.years);

  return (
    <main className="work-page">
      <p className="meta work-page__crumb">
        <Link to="/work">Work</Link>
        {parent ? (
          <>
            {" · "}
            <Link to={`/work/${parent.slug}`}>{parent.name}</Link>
          </>
        ) : null}
      </p>
      <h1 className="work-page__name">{work.name}</h1>
      <p className="meta work-page__years">
        {years}
        {work.count != null ? ` · ${work.count.toLocaleString()} records` : ""}
        {work.image_count != null ? ` · ${work.image_count.toLocaleString()} with images` : ""}
      </p>
      <p className="work-page__counts">
        {mediums.map((m, i) => (
          <span key={m.slug}>
            {i ? " · " : null}
            <Link to={`/archive?m=${encodeURIComponent(m.slug)}&w=${encodeURIComponent(work.slug)}`}>
              {m.domain} {m.count.toLocaleString()}
            </Link>
          </span>
        ))}
      </p>

      {mosaic.length ? (
        <section className="work-page__mosaic wall" aria-label="Cover mosaic">
          {mosaic.map((row) => (
            <Tile key={row.id} tile={asTile(row)} labeled />
          ))}
        </section>
      ) : null}

      {threads.length ? (
        <section className="work-page__threads" aria-label="Threads in this work">
          <h2 className="meta meta-ink">Threads in this work</h2>
          <div className="work-page__thread-row">
            {threads.map((th) => {
              const cover =
                mosaic.find((r) => th.ids.includes(r.id)) ??
                pool.find((r) => th.ids.includes(r.id)) ??
                mosaic[0];
              return (
                <Link key={th.slug} to={`/thread/${th.slug}`} className="work-page__thread">
                  {cover ? <Tile tile={asTile(cover)} to={false} /> : null}
                  <span className="meta">Thread {String(th.number).padStart(2, "0")}</span>
                  <span className="work-page__thread-name">{th.name}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {children.length ? (
        <p className="meta work-page__children">
          Also{" "}
          {children.map((c, i) => (
            <span key={c.slug}>
              {i ? ", " : null}
              <Link to={`/work/${c.slug}`}>{c.name}</Link>
            </span>
          ))}
        </p>
      ) : null}

      {mediums.map((m) => {
        if (m.slug === "music") {
          const n = m.count;
          return (
            <section key={m.slug} className="work-sec" aria-label="Music">
              <div className="work-sec__head">
                <h2 className="meta meta-ink">Music</h2>
                <span className="meta">{n.toLocaleString()}</span>
              </div>
              {musicRows.length ? (
                <div className="work-sec__compact">
                  {musicRows.map((row) => (
                    <Link key={row.id} to={`/record/${row.id}`} className="work-sec__row">
                      <span className="work-sec__title">{row.t}</span>
                      <span className="meta">{row.y ?? "—"}</span>
                      <span className="meta">{"ty" in row ? row.ty : ""}</span>
                      <span className="meta">{"s" in row ? row.s : ""}</span>
                    </Link>
                  ))}
                </div>
              ) : null}
              <Link
                className="work-sec__all"
                to={`/archive?mode=index&m=music&w=${encodeURIComponent(work.slug)}`}
              >
                View all {n.toLocaleString()} in Index
              </Link>
            </section>
          );
        }

        const tiles = pool.filter((v) => v.m === m.slug);
        const shown = tiles.slice(0, IMAGE_ROW_CAP);
        if (!shown.length && m.count === 0) return null;
        return (
          <section key={m.slug} className="work-sec" aria-label={m.domain}>
            <div className="work-sec__head">
              <h2 className="meta meta-ink">{m.domain}</h2>
              <span className="meta">{m.count.toLocaleString()}</span>
            </div>
            {shown.length ? (
              <div className="work-sec__strip">
                {shown.map((row) => (
                  <Tile key={row.id} tile={asTile(row)} />
                ))}
              </div>
            ) : null}
            {m.count > shown.length ? (
              <Link
                className="work-sec__all"
                to={
                  shown.length
                    ? `/archive?m=${encodeURIComponent(m.slug)}&w=${encodeURIComponent(work.slug)}`
                    : `/archive?mode=index&m=${encodeURIComponent(m.slug)}&w=${encodeURIComponent(work.slug)}`
                }
              >
                View all {m.count.toLocaleString()} in {shown.length ? "Archive" : "Index"}
              </Link>
            ) : null}
          </section>
        );
      })}
    </main>
  );
}
