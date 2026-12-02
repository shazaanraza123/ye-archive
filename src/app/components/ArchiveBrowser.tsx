import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  PAGE_SIZE,
  RECORD_COUNT,
  UNREALIZED_STATUSES,
  filterHits,
  loadSearchIndex,
  slugify,
  thumb,
  type SearchHit,
  type VisualRow,
} from "@/lib/archive";
import { workBySlug, workSlugFor } from "@/lib/works";
import { useVisualIndex } from "../useArchive";
import { Tile } from "./Tile";
import { TileGrid } from "./TileGrid";

type Mode = "images" | "index";

type Props = {
  label: string;
  domain?: string;
  yearLock?: string;
  personName?: string;
  unrealized?: boolean;
  sub?: "year" | "status";
};

function workKey(hit: { title?: string | null; project?: string | null; era?: string | null }): string | null {
  return workSlugFor(hit) ?? (hit.project ? slugify(hit.project) : null);
}

function useOnScreen(key: string, enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setTick((n) => n + 1);
      },
      { rootMargin: "800px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [key, enabled]);
  return { ref, tick };
}

export function ArchiveBrowser({
  label,
  domain,
  yearLock,
  personName,
  unrealized = false,
  sub = "year",
}: Props) {
  const [params, setParams] = useSearchParams();
  const visual = useVisualIndex();
  const person = personName ?? params.get("person") ?? "";
  const year = yearLock ?? params.get("y") ?? "";
  const work = params.get("w") ?? "";
  const status = params.get("status") ?? "";
  const source = params.get("source") ?? "";
  const q = params.get("q") ?? "";
  const mode: Mode =
    params.get("mode") === "index" || (Boolean(person) && params.get("mode") !== "images") ? "index" : "images";

  const [index, setIndex] = useState<SearchHit[] | null>(null);
  useEffect(() => {
    if (mode !== "index") return;
    let alive = true;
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
  }, [mode]);

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  const imageRows = useMemo(() => {
    const rows = visual ?? [];
    return rows
      .filter((row) => {
        if (domain && row.m !== domain) return false;
        if (unrealized && !UNREALIZED_STATUSES.includes(row.s)) return false;
        if (year && row.y !== year) return false;
        if (work && row.w !== work) return false;
        if (status && row.s !== status) return false;
        if (source && row.o !== source) return false;
        if (q) {
          const hay = `${row.t} ${row.y ?? ""} ${row.m} ${row.w ?? ""} ${row.s}`.toLowerCase();
          if (!hay.includes(q.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => (a.y ?? "9999").localeCompare(b.y ?? "9999") || a.t.localeCompare(b.t));
  }, [visual, domain, unrealized, year, work, status, source, q]);

  const listRows = useMemo(() => {
    if (!index) return [];
    let rows = filterHits(index, {
      year: year || undefined,
      domain: domain || undefined,
      status: status || undefined,
      source: source || undefined,
      q: q || undefined,
      person: person || undefined,
    });
    if (unrealized) rows = rows.filter((hit) => UNREALIZED_STATUSES.includes(hit.status));
    if (work) rows = rows.filter((hit) => workKey(hit) === work);
    return rows.sort((a, b) => (a.year ?? "9999").localeCompare(b.year ?? "9999") || a.title.localeCompare(b.title));
  }, [index, year, domain, status, source, q, person, unrealized, work]);

  const facetPool = useMemo(() => {
    const rows = visual ?? [];
    return rows.filter((row) => {
      if (domain && row.m !== domain) return false;
      if (unrealized && !UNREALIZED_STATUSES.includes(row.s)) return false;
      return true;
    });
  }, [visual, domain, unrealized]);

  function options(key: "y" | "w" | "s" | "o", ignore: "y" | "w" | "s" | "o") {
    const map = new Map<string, number>();
    for (const row of facetPool) {
      if (ignore !== "y" && year && row.y !== year) continue;
      if (ignore !== "w" && work && row.w !== work) continue;
      if (ignore !== "s" && status && row.s !== status) continue;
      if (ignore !== "o" && source && row.o !== source) continue;
      if (q) {
        const hay = `${row.t} ${row.y ?? ""} ${row.m}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) continue;
      }
      const value = key === "y" ? row.y : key === "w" ? row.w : key === "s" ? row.s : row.o;
      if (!value) continue;
      map.set(value, (map.get(value) ?? 0) + 1);
    }
    return [...map.entries()]
      .sort((a, b) => (key === "y" ? a[0].localeCompare(b[0]) : a[0].localeCompare(b[0])))
      .map(([value, count]) => ({ value, count }));
  }

  const filterKey = `${mode}|${domain}|${year}|${work}|${status}|${source}|${q}|${person}|${unrealized}`;
  const [count, setCount] = useState(PAGE_SIZE);
  const ready = mode === "images" ? Boolean(visual) : Boolean(index);
  const total = mode === "images" ? imageRows.length : listRows.length;
  const { ref, tick } = useOnScreen(`${filterKey}|${count}`, ready && count < total);
  useEffect(() => {
    setCount(PAGE_SIZE);
  }, [filterKey]);
  useEffect(() => {
    if (tick > 0) setCount((n) => n + PAGE_SIZE);
  }, [tick]);

  const shownImages = imageRows.slice(0, count);
  const shownList = listRows.slice(0, count);
  const activeCount = mode === "images" ? (visual ? imageRows.length : null) : index ? listRows.length : null;
  const byId = useMemo(() => new Map((visual ?? []).map((row) => [row.id, row])), [visual]);
  const listLabel = index
    ? listRows.length.toLocaleString("en-US")
    : !year && !work && !status && !source && !q && !person && !domain && !unrealized
      ? RECORD_COUNT.toLocaleString("en-US")
      : "";

  return (
    <div>
      <p className="label page-label">
        {label} · {activeCount === null ? "" : activeCount.toLocaleString("en-US")}
      </p>
      <div className="filters">
        <div className="filters__left">
          {!yearLock ? (
            <FilterMenu label="YEAR" value={year} options={options("y", "y")} onChange={(v) => setParam("y", v)} />
          ) : null}
          <FilterMenu
            label="WORK"
            value={work}
            options={options("w", "w")}
            format={(value) => workBySlug(value)?.label ?? value}
            onChange={(v) => setParam("w", v)}
          />
          {!unrealized ? (
            <FilterMenu
              label="STATUS"
              value={status}
              options={options("s", "s")}
              onChange={(v) => setParam("status", v)}
            />
          ) : null}
          <FilterMenu label="SOURCE" value={source} options={options("o", "o")} onChange={(v) => setParam("source", v)} />
        </div>
        <div className="filters__right label">
          <button type="button" className={mode === "images" ? "is-on" : ""} onClick={() => setParam("mode", "images")}>
            IMAGES {imageRows.length.toLocaleString("en-US")}
          </button>
          <span>/</span>
          <button type="button" className={mode === "index" ? "is-on" : ""} onClick={() => setParam("mode", "index")}>
            LIST {listLabel}
          </button>
        </div>
      </div>
      <div className="chips label">
        {year ? (
          <button type="button" onClick={() => (yearLock ? undefined : setParam("y", ""))}>
            YEAR {year} ×
          </button>
        ) : null}
        {work ? (
          <button type="button" onClick={() => setParam("w", "")}>
            WORK {workBySlug(work)?.label ?? work} ×
          </button>
        ) : null}
        {status ? (
          <button type="button" onClick={() => setParam("status", "")}>
            STATUS {status} ×
          </button>
        ) : null}
        {source ? (
          <button type="button" onClick={() => setParam("source", "")}>
            SOURCE {source} ×
          </button>
        ) : null}
        {person ? <span className="label--ink">PERSON {person}</span> : null}
      </div>
      {mode === "images" ? (
        visual ? (
          shownImages.length ? (
            <TileGrid>
              {shownImages.map((row, i) => (
                <Tile
                  key={row.id}
                  id={row.id}
                  title={row.t}
                  year={row.y}
                  sub={sub === "status" ? row.s : (row.y ?? undefined)}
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
        )
      ) : index ? (
        shownList.length ? (
          <div>
            {shownList.map((hit) => (
              <ListRow key={hit.id} hit={hit} visual={byId.get(hit.id)} />
            ))}
          </div>
        ) : (
          <p className="label">NO RESULTS</p>
        )
      ) : (
        <p className="label">LOADING</p>
      )}
      <div className="sentinel" ref={ref} />
    </div>
  );
}

function FilterMenu({
  label,
  value,
  options,
  onChange,
  format = (item) => item,
}: {
  label: string;
  value: string;
  options: { value: string; count: number }[];
  onChange: (value: string) => void;
  format?: (value: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div className="fmenu" ref={ref}>
      <button type="button" className={`label ${value ? "is-on" : ""}`} onClick={() => setOpen((v) => !v)}>
        {label}
      </button>
      {open ? (
        <div className="fmenu__list" role="listbox">
          <button type="button" className="label" onClick={() => { onChange(""); setOpen(false); }}>
            ALL
          </button>
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`label ${opt.value === value ? "is-on" : ""}`}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              <span>{format(opt.value)}</span>
              <span>{opt.count.toLocaleString("en-US")}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ListRow({ hit, visual }: { hit: SearchHit; visual?: VisualRow }) {
  const src = visual?.h ? thumb(visual.h, 400) : null;
  return (
    <Link to={`/record/${hit.id}`} className="list-row">
      {src ? <img className="list-row__thumb" src={src} alt="" width={32} height={32} /> : <span className="list-row__empty" />}
      <span className="label list-row__text">
        {hit.title} · {hit.project ?? hit.era ?? hit.domain} · {hit.year ?? "—"} · {hit.status}
      </span>
    </Link>
  );
}
