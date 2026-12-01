import type { VisualRow } from "./archive";

export type ArchiveMode = "images" | "index";

export type ArchiveQuery = {
  mode: ArchiveMode;
  m: string;
  w: string;
  y: string;
  decade: string;
  s: string;
  p: string;
  src: string;
  q: string;
};

export type TextRow = {
  id: string;
  t: string;
  y: string | null;
  m: string;
  ty: string;
  w: string | null;
  s: string;
  src: string | null;
  i?: string | null;
};

export const TEXT_DECADES = [
  "1910s",
  "1940s",
  "1950s",
  "1960s",
  "1970s",
  "1980s",
  "1990s",
  "2000s",
  "2010s",
  "2020s",
  "undated",
] as const;

export const STATUS_RELEASED = new Set(["RELEASED", "REALIZED", "FULL"]);
export const STATUS_UNREALIZED = new Set([
  "UNRELEASED",
  "PROTOTYPE",
  "SAMPLE",
  "CONCEPT",
  "CANCELLED",
  "LOST",
  "NEVER RECORDED",
  "PARTIAL",
]);
export const STATUS_UNCONFIRMED = new Set(["UNCONFIRMED", "RUMORED", "CONFLICTING SOURCES"]);

export const STATUS_GROUPS = [
  { id: "released", label: "Released" },
  { id: "unrealized", label: "Unrealized" },
  { id: "unconfirmed", label: "Unconfirmed" },
] as const;

const KEYS = ["mode", "m", "w", "y", "decade", "s", "p", "src", "q"] as const;

export function emptyQuery(): ArchiveQuery {
  return { mode: "images", m: "", w: "", y: "", decade: "", s: "", p: "", src: "", q: "" };
}

export function parseArchiveParams(sp: URLSearchParams): ArchiveQuery {
  const mode = sp.get("mode") === "index" ? "index" : "images";
  return {
    mode,
    m: (sp.get("m") ?? "").toLowerCase(),
    w: sp.get("w") ?? "",
    y: sp.get("y") ?? "",
    decade: sp.get("decade") ?? "",
    s: sp.get("s") ?? "",
    p: sp.get("p") ?? "",
    src: sp.get("src") ?? "",
    q: sp.get("q") ?? "",
  };
}

export function archiveSearch(q: ArchiveQuery): string {
  const sp = new URLSearchParams();
  if (q.mode === "index") sp.set("mode", "index");
  for (const key of KEYS) {
    if (key === "mode") continue;
    const v = q[key];
    if (v) sp.set(key, v);
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function hasFilters(q: ArchiveQuery): boolean {
  return Boolean(q.m || q.w || q.y || q.decade || q.s || q.p || q.src || q.q);
}

export function decadeOfYear(year: string | null | undefined): string {
  if (!year || !/^\d{4}$/.test(year)) return "undated";
  return `${year.slice(0, 3)}0s`;
}

export function decadesForQuery(q: ArchiveQuery): string[] {
  if (q.y) return [decadeOfYear(q.y)];
  if (q.decade && TEXT_DECADES.includes(q.decade as (typeof TEXT_DECADES)[number])) return [q.decade];
  return [...TEXT_DECADES];
}

function statusMatch(rowStatus: string, s: string): boolean {
  if (!s) return true;
  const needle = s.toLowerCase();
  const up = rowStatus.toUpperCase();
  if (needle === "released") return STATUS_RELEASED.has(up);
  if (needle === "unrealized") return STATUS_UNREALIZED.has(up);
  if (needle === "unconfirmed") return STATUS_UNCONFIRMED.has(up);
  return up === s.toUpperCase();
}

export function rowMatches(
  row: { id: string; t: string; y: string | null; m: string; ty?: string; w: string | null; s: string; src: string | null },
  q: ArchiveQuery,
  personIds: Set<string> | null,
): boolean {
  if (q.m && row.m !== q.m) return false;
  if (q.w && row.w !== q.w) return false;
  if (q.y && row.y !== q.y) return false;
  if (q.decade && decadeOfYear(row.y) !== q.decade) return false;
  if (q.s && !statusMatch(row.s, q.s)) return false;
  if (q.src && (row.src ?? "") !== q.src) return false;
  if (personIds && !personIds.has(row.id)) return false;
  if (q.q) {
    const needle = q.q.trim().toLowerCase();
    if (needle.length >= 2) {
      const hay = `${row.t} ${row.ty ?? ""} ${row.w ?? ""} ${row.y ?? ""}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
  }
  return true;
}

export function filterRows<T extends VisualRow | TextRow>(
  rows: T[],
  q: ArchiveQuery,
  personIds: Set<string> | null,
): T[] {
  if (!hasFilters(q) && !personIds) return rows;
  return rows.filter((row) => rowMatches(row, q, personIds));
}

const decadeCache = new Map<string, Promise<TextRow[]>>();

export function loadTextDecade(decade: string): Promise<TextRow[]> {
  if (!decadeCache.has(decade)) {
    decadeCache.set(
      decade,
      fetch(`/idx/text/${decade}.json`).then((res) => (res.ok ? res.json() : [])),
    );
  }
  return decadeCache.get(decade)!;
}

export function loadTextDecades(decades: string[]): Promise<TextRow[]> {
  return Promise.all(decades.map(loadTextDecade)).then((lists) => {
    const rows = lists.flat();
    rows.sort((a, b) => (b.y ?? "").localeCompare(a.y ?? "") || a.t.localeCompare(b.t));
    return rows;
  });
}

export const SHOWN_KEY = "ye-archive-shown";
export const LAST_QUERY_KEY = "ye-archive-last";
export const BATCH = 60;

export function readShown(key: string): number {
  try {
    const raw = sessionStorage.getItem(SHOWN_KEY);
    if (!raw) return BATCH;
    const parsed = JSON.parse(raw) as { key?: string; shown?: number };
    if (parsed.key === key && typeof parsed.shown === "number") return Math.max(BATCH, parsed.shown);
  } catch {
    /* ignore */
  }
  return BATCH;
}

export function writeShown(key: string, shown: number) {
  try {
    sessionStorage.setItem(SHOWN_KEY, JSON.stringify({ key, shown }));
  } catch {
    /* ignore */
  }
}

export function readLastArchiveHref(): string {
  try {
    const s = sessionStorage.getItem(LAST_QUERY_KEY);
    if (s) return `/archive${s}`;
  } catch {
    /* ignore */
  }
  return "/archive";
}

export function writeLastArchive(search: string) {
  try {
    sessionStorage.setItem(LAST_QUERY_KEY, search);
  } catch {
    /* ignore */
  }
}

const SCROLL_KEY = "ye-archive-scroll";

export function readScroll(key: string): number | null {
  try {
    const raw = sessionStorage.getItem(SCROLL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { key?: string; y?: number };
    if (parsed.key === key && typeof parsed.y === "number") return parsed.y;
  } catch {
    /* ignore */
  }
  return null;
}

export function writeScroll(key: string, y: number) {
  try {
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ key, y }));
  } catch {
    /* ignore */
  }
}
