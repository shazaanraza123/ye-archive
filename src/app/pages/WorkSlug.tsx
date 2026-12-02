import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { PAGE_SIZE, type VisualRow, type WorkIndex } from "@/lib/archive";
import { yearSpan } from "@/lib/works";
import { useJson } from "../useArchive";
import { Tile } from "../components/Tile";
import { TileGrid } from "../components/TileGrid";

const MEDIUM_ORDER = [
  "DESIGN",
  "FASHION",
  "MUSIC",
  "PHOTOGRAPHY",
  "PERFORMANCE",
  "FILM",
  "OBJECTS",
  "EPHEMERA",
  "WRITING",
];

type ProjectRow = WorkIndex & { project?: string | string[] };

export function WorkSlug() {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const medium = params.get("m") ?? "";
  const data = useJson<{ works: WorkIndex[]; projects: ProjectRow[] }>("/index/projects.json");
  const [visual, setVisual] = useState<VisualRow[] | null>(null);
  useEffect(() => {
    let alive = true;
    setVisual(null);
    fetch(`/idx/w/${encodeURIComponent(slug)}.json`, { credentials: "omit", mode: "cors" })
      .then(async (res) => (res.ok ? ((await res.json()) as VisualRow[]) : []))
      .then((rows) => {
        if (alive) setVisual(rows);
      })
      .catch(() => {
        if (alive) setVisual([]);
      });
    return () => {
      alive = false;
    };
  }, [slug]);
  const work =
    data?.works.find((item) => item.slug === slug) ?? data?.projects.find((item) => item.slug === slug) ?? null;

  const tiles = useMemo(() => {
    const rows = (visual ?? []).filter((row) => row.w === slug && (!medium || row.m === medium));
    return rows.sort((a, b) => (a.y ?? "9999").localeCompare(b.y ?? "9999") || a.t.localeCompare(b.t));
  }, [visual, slug, medium]);

  const [count, setCount] = useState(PAGE_SIZE);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setCount(PAGE_SIZE);
  }, [slug, medium]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || tiles.length === 0 || count >= tiles.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setCount((n) => n + PAGE_SIZE);
      },
      { rootMargin: "800px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [slug, medium, tiles.length, count]);

  if (data && !work) {
    return (
      <main>
        <p className="label page-label">NO RESULTS</p>
        <Link to="/work" className="label">
          WORK
        </Link>
      </main>
    );
  }

  const label = work?.label ?? (typeof work?.project === "string" ? work.project : slug);
  const domains = work?.domains ?? {};
  const order = [
    ...MEDIUM_ORDER.filter((name) => domains[name]),
    ...Object.keys(domains).filter((name) => !MEDIUM_ORDER.includes(name)).sort(),
  ];
  const span = yearSpan(work?.years);
  const totalForFilter = medium ? (domains[medium] ?? 0) : (work?.count ?? 0);
  const without = Math.max(0, totalForFilter - tiles.length);

  function setMedium(next: string) {
    const paramsNext = new URLSearchParams(params);
    if (next) paramsNext.set("m", next);
    else paramsNext.delete("m");
    setParams(paramsNext);
  }

  return (
    <main>
      <header className="work-head">
        <h1 className="title">{label}</h1>
        <p className="label">
          {span ? `${span} · ` : ""}
          {(work?.count ?? 0).toLocaleString("en-US")} ITEMS
        </p>
      </header>
      <div className="tabs">
        <button type="button" className={`label ${medium ? "" : "is-on"}`} onClick={() => setMedium("")}>
          ALL {(work?.count ?? 0).toLocaleString("en-US")}
        </button>
        {order.map((name) => (
          <button
            key={name}
            type="button"
            className={`label ${medium === name ? "is-on" : ""}`}
            onClick={() => setMedium(name)}
          >
            {name} {(domains[name] ?? 0).toLocaleString("en-US")}
          </button>
        ))}
      </div>
      {visual ? (
        tiles.length ? (
          <TileGrid>
            {tiles.slice(0, count).map((row: VisualRow, i) => (
              <Tile
                key={row.id}
                id={row.id}
                title={row.t}
                year={row.y}
                sub={row.m}
                hash={row.h}
                kind={row.k}
                priority={i < 4}
              />
            ))}
          </TileGrid>
        ) : (
          <p className="label">NO RESULTS</p>
        )
      ) : (
        <p className="label">LOADING</p>
      )}
      <div className="sentinel" ref={sentinel} />
      {work && visual && without > 0 ? (
        <p className="label more-line">
          {without.toLocaleString("en-US")} RECORDS WITHOUT IMAGES ·{" "}
          <Link to={`/archive?w=${slug}&mode=index`}>VIEW LIST</Link>
        </p>
      ) : null}
    </main>
  );
}
