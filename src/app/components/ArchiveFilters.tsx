import { MEDIUMS } from "@/lib/archive";
import {
  STATUS_GROUPS,
  TEXT_DECADES,
  type ArchiveQuery,
} from "@/lib/archive-query";

type WorkOpt = { slug: string; name: string };
type PersonOpt = { slug: string; display_name: string; record_count: number };
type SourceOpt = { name: string; count: number };

type Props = {
  query: ArchiveQuery;
  years: string[];
  works: WorkOpt[];
  people: PersonOpt[];
  sources: SourceOpt[];
  imageCount: number | null;
  indexCount: number | null;
  onChange: (patch: Partial<ArchiveQuery>) => void;
  onClear: () => void;
  sheet: boolean;
  onOpenSheet: () => void;
  onCloseSheet: () => void;
};

function Chip({
  on,
  children,
  onClick,
}: {
  on: boolean;
  children: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={on ? "is-on" : ""} onClick={onClick}>
      {children}
    </button>
  );
}

function countLabel(n: number | null): string {
  return n == null ? "…" : n.toLocaleString();
}

export function ArchiveFilters({
  query,
  years,
  works,
  people,
  sources,
  imageCount,
  indexCount,
  onChange,
  onClear,
  sheet,
  onOpenSheet,
  onCloseSheet,
}: Props) {
  const decadeYears = query.decade
    ? years.filter((y) => y.startsWith(query.decade.slice(0, 3)))
    : query.y
      ? years.filter((y) => y.slice(0, 3) === query.y.slice(0, 3))
      : [];

  const body = (
    <>
      <div className="arch-filters__block">
        <p className="meta">Medium</p>
        <div className="arch-filters__chips">
          {MEDIUMS.map((m) => (
            <Chip key={m.slug} on={query.m === m.slug} onClick={() => onChange({ m: query.m === m.slug ? "" : m.slug })}>
              {m.domain}
            </Chip>
          ))}
        </div>
      </div>
      <div className="arch-filters__block">
        <p className="meta">Decade</p>
        <div className="arch-filters__chips">
          {TEXT_DECADES.filter((d) => d !== "undated").map((d) => (
            <Chip
              key={d}
              on={query.decade === d || (!!query.y && query.y.startsWith(d.slice(0, 3)))}
              onClick={() => onChange({ decade: query.decade === d ? "" : d, y: "" })}
            >
              {d.toUpperCase()}
            </Chip>
          ))}
          <Chip on={query.decade === "undated"} onClick={() => onChange({ decade: query.decade === "undated" ? "" : "undated", y: "" })}>
            Undated
          </Chip>
        </div>
        {decadeYears.length ? (
          <div className="arch-filters__chips arch-filters__years">
            {decadeYears.map((y) => (
              <Chip key={y} on={query.y === y} onClick={() => onChange({ y: query.y === y ? "" : y, decade: "" })}>
                {y}
              </Chip>
            ))}
          </div>
        ) : null}
      </div>
      <div className="arch-filters__block arch-filters__selects">
        <label>
          <span className="meta">Work</span>
          <select value={query.w} onChange={(e) => onChange({ w: e.target.value })}>
            <option value="">All works</option>
            {works.map((w) => (
              <option key={w.slug} value={w.slug}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="meta">Status</span>
          <select value={query.s} onChange={(e) => onChange({ s: e.target.value })}>
            <option value="">All statuses</option>
            {STATUS_GROUPS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="meta">Source</span>
          <select value={query.src} onChange={(e) => onChange({ src: e.target.value })}>
            <option value="">All sources</option>
            {sources.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({s.count.toLocaleString()})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="meta">Person</span>
          <select value={query.p} onChange={(e) => onChange({ p: e.target.value })}>
            <option value="">Anyone</option>
            {people.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.display_name} ({p.record_count})
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="arch-filters__block">
        <label className="arch-filters__q">
          <span className="meta">Contains</span>
          <input
            type="search"
            value={query.q}
            placeholder="Title or type"
            onChange={(e) => onChange({ q: e.target.value })}
          />
        </label>
      </div>
    </>
  );

  return (
    <>
      <div className="arch-bar">
        <div className="arch-mode" role="tablist" aria-label="Archive mode">
          <button
            type="button"
            role="tab"
            aria-selected={query.mode === "images"}
            className={query.mode === "images" ? "is-on" : ""}
            onClick={() => onChange({ mode: "images" })}
          >
            Images {countLabel(imageCount)}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={query.mode === "index"}
            className={query.mode === "index" ? "is-on" : ""}
            onClick={() => onChange({ mode: "index" })}
          >
            Index {countLabel(indexCount)}
          </button>
        </div>
        <button type="button" className="arch-bar__filter" onClick={onOpenSheet}>
          Filter
        </button>
      </div>
      <div className="arch-filters arch-filters--desktop">{body}</div>
      {sheet ? (
        <div className="arch-sheet" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="arch-sheet__bar">
            <span className="meta meta-ink">Filter</span>
            <button type="button" onClick={onCloseSheet}>
              Close
            </button>
          </div>
          <div className="arch-sheet__body">{body}</div>
          <div className="arch-sheet__foot">
            <button type="button" onClick={onClear}>
              Clear filters
            </button>
            <button type="button" className="arch-sheet__apply" onClick={onCloseSheet}>
              Done
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
