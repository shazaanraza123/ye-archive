import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import {
  GLOW_ID,
  loadRecord,
  localSrc,
  slugify,
  thumb,
  type BgKind,
  type PackedRecord,
  type VisualRow,
} from "@/lib/archive";
import { workBySlug, workSlugFor } from "@/lib/works";
import { useVisualIndex } from "../useArchive";
import { EraRow } from "../components/EraRow";
import { TextTile } from "../components/TextTile";
import { Tile } from "../components/Tile";

type Shot = {
  src: string;
  master: string;
  hash?: string;
  kind: BgKind;
  bg?: string;
  width: number | null;
  height: number | null;
};

function shotsOf(record: PackedRecord): Shot[] {
  return record.images
    .filter((img) => img.local_path)
    .map((img) => {
      const master = localSrc(img.local_path) ?? "";
      const kind = img.bg_kind ?? "photo";
      return {
        src: img.hash ? thumb(img.hash, 1200) : master,
        master,
        hash: img.hash,
        kind,
        bg: img.bg_hex,
        width: img.width,
        height: img.height,
      };
    })
    .filter((shot) => shot.master);
}

export function RecordPage() {
  const { id = GLOW_ID } = useParams();
  const [found, setFound] = useState<PackedRecord | null>(null);
  const [missing, setMissing] = useState(false);
  const [view, setView] = useState(0);
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(false);
  const visual = useVisualIndex();

  useEffect(() => {
    setFound(null);
    setMissing(false);
    setView(0);
    setOpen(false);
    let alive = true;
    loadRecord(id).then((row) => {
      if (!alive) return;
      if (row) setFound(row);
      else setMissing(true);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const shots = useMemo(() => (found ? shotsOf(found) : []), [found]);
  const current = shots[view] ?? shots[0];

  useEffect(() => {
    setOn(false);
  }, [current?.src]);

  if (missing) {
    return (
      <main>
        <p className="label page-label">NO RESULTS</p>
      </main>
    );
  }
  if (!found) {
    return (
      <main>
        <p className="label page-label">LOADING</p>
      </main>
    );
  }

  const self = visual?.find((row) => row.id === found.id);
  const workSlug = self?.w ?? workSlugFor(found) ?? (found.project ? slugify(found.project) : null);
  const work = workSlug ? workBySlug(workSlug) : undefined;
  const workLabel = work?.label ?? found.project;

  return (
    <main>
      <div className="record">
        <div>
          {current ? (
            <Stage
              shot={current}
              title={found.title}
              year={found.year}
              on={on}
              setOn={setOn}
              onOpen={() => setOpen(true)}
              onStep={(dir) => setView((v) => Math.min(shots.length - 1, Math.max(0, v + dir)))}
            />
          ) : (
            <TextTile title={found.title} medium={found.domain} year={found.year} />
          )}
          {shots.length > 1 ? (
            <p className="label record__count">
              {view + 1}/{shots.length}
            </p>
          ) : null}
          {shots.length > 1 ? (
            <div className="record__thumbs">
              {shots.map((shot, i) => (
                <button key={`${shot.master}-${i}`} type="button" className={i === view ? "is-on" : ""} onClick={() => setView(i)}>
                  <img src={shot.hash ? thumb(shot.hash, 400) : shot.master} alt="" width={64} height={64} />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <aside className="record__side">
          <h1 className="title">{found.title}</h1>
          {found.year ? (
            <Line k="YEAR" v={<Link to={`/archive?y=${found.year}`}>{found.year}</Link>} />
          ) : null}
          {workLabel && workSlug ? (
            <Line k="WORK" v={<Link to={`/work/${workSlug}`}>{workLabel}</Link>} />
          ) : null}
          {found.domain ? (
            <Line k="MEDIUM" v={<Link to={`/medium/${found.domain.toLowerCase()}`}>{found.domain}</Link>} />
          ) : null}
          {found.type ? (
            <Line
              k="TYPE"
              v={found.subtype && found.subtype.toLowerCase() !== found.type.toLowerCase() ? `${found.type} / ${found.subtype}` : found.type}
            />
          ) : null}
          {found.status ? <Line k="STATUS" v={found.status} /> : null}
          {found.source?.name ? (
            <Line
              k="SOURCE"
              v={
                found.source.url ? (
                  <a href={found.source.url} target="_blank" rel="noreferrer">
                    {found.source.name} ↗
                  </a>
                ) : (
                  found.source.name
                )
              }
            />
          ) : null}
          {found.description ? <p className="body">{found.description}</p> : null}
        </aside>
        <div className="record__below">
          <Related
            title="SAME WORK · OTHER MEDIUM"
            href={workSlug ? `/archive?w=${workSlug}` : undefined}
            rows={
              visual && workSlug
                ? visual
                    .filter((row) => row.w === workSlug && row.m !== found.domain && row.id !== found.id)
                    .sort((a, b) => a.id.localeCompare(b.id))
                    .slice(0, 6)
                : []
            }
          />
          <Related
            title="DOCUMENTED LINK"
            rows={(found.related_records ?? [])
              .map((rid) => visual?.find((row) => row.id === rid))
              .filter((row): row is VisualRow => Boolean(row))
              .slice(0, 6)}
          />
          <Related
            title="SAME YEAR"
            href={found.year ? `/archive?y=${found.year}` : undefined}
            rows={
              visual && found.year
                ? visual
                    .filter((row) => row.y === found.year && row.id !== found.id)
                    .sort((a, b) => a.id.localeCompare(b.id))
                    .slice(0, 6)
                : []
            }
          />
        </div>
      </div>
      {open && current ? (
        <div className="lightbox" role="dialog" aria-label={found.title}>
          <button type="button" className="label lightbox__close" onClick={() => setOpen(false)}>
            CLOSE
          </button>
          <img src={current.master} alt={found.title} />
        </div>
      ) : null}
    </main>
  );
}

function Line({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="record__line label">
      <span className="record__k">{k}</span>
      <span className="record__v">{v}</span>
    </div>
  );
}

function Stage({
  shot,
  title,
  year,
  on,
  setOn,
  onOpen,
  onStep,
}: {
  shot: Shot;
  title: string;
  year: string | null;
  on: boolean;
  setOn: (v: boolean) => void;
  onOpen: () => void;
  onStep: (dir: number) => void;
}) {
  const contain = shot.kind !== "photo";
  const startX = useRef(0);
  const swiped = useRef(false);
  return (
    <div
      className="record__stage"
      style={shot.kind === "dark" ? { background: shot.bg || "#111111" } : undefined}
      onTouchStart={(e) => {
        startX.current = e.changedTouches[0].clientX;
        swiped.current = false;
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - startX.current;
        if (dx > 40) {
          swiped.current = true;
          onStep(-1);
        } else if (dx < -40) {
          swiped.current = true;
          onStep(1);
        }
      }}
    >
      <img
        src={shot.src}
        alt={year ? `${title}, ${year}` : title}
        width={shot.width ?? 1200}
        height={shot.height ?? 1200}
        loading="eager"
        decoding="async"
        {...{ fetchpriority: "high" }}
        className={`tile__img tile__img--${contain ? "contain" : "cover"}${shot.kind === "light" ? " is-light" : ""}${on ? " is-on" : ""}`}
        onLoad={() => setOn(true)}
        onClick={() => {
          if (swiped.current) {
            swiped.current = false;
            return;
          }
          onOpen();
        }}
      />
    </div>
  );
}

function Related({ title, href, rows }: { title: string; href?: string; rows: VisualRow[] }) {
  if (!rows.length) return null;
  return (
    <EraRow title={title} href={href}>
      {rows.map((row) => (
        <Tile key={row.id} id={row.id} title={row.t} year={row.y} sub={row.m} hash={row.h} kind={row.k} />
      ))}
    </EraRow>
  );
}
