import { MEDIUMS, type VisualRow, type WorkSummary } from "./archive";

export function formatYears(years: [string, string] | undefined): string {
  if (!years?.length) return "";
  const [a, b] = years;
  return a === b ? a : `${a}–${b}`;
}

export function sortWorks(works: WorkSummary[], sort: "chrono" | "size"): WorkSummary[] {
  const copy = [...works];
  if (sort === "size") {
    copy.sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.name.localeCompare(b.name));
    return copy;
  }
  copy.sort((a, b) => {
    const ay = a.years?.[0] ?? "";
    const by = b.years?.[0] ?? "";
    if (ay !== by) return ay.localeCompare(by);
    const az = a.years?.[1] ?? "";
    const bz = b.years?.[1] ?? "";
    if (az !== bz) return az.localeCompare(bz);
    return a.name.localeCompare(b.name);
  });
  return copy;
}

export function mediumOrder(domains: Record<string, number> | undefined): { slug: string; domain: string; count: number }[] {
  if (!domains) return [];
  const known = MEDIUMS.map((m) => ({
    slug: m.slug,
    domain: m.domain,
    count: domains[m.domain] ?? 0,
  })).filter((m) => m.count > 0);
  const seen = new Set(known.map((m) => m.domain));
  const extra = Object.entries(domains)
    .filter(([domain, count]) => count > 0 && !seen.has(domain))
    .map(([domain, count]) => ({ slug: domain.toLowerCase(), domain, count }));
  return [...known, ...extra];
}

/** Round-robin across mediums so the mosaic shows 2+ mediums when the Work has them. */
export function pickMosaic(visual: VisualRow[], workSlug: string, preferred: string[], max = 12): VisualRow[] {
  const byId = new Map(visual.map((v) => [v.id, v]));
  const pool = visual.filter((v) => v.w === workSlug && v.i);
  const byMed = new Map<string, VisualRow[]>();
  for (const row of pool) {
    const list = byMed.get(row.m) ?? [];
    list.push(row);
    byMed.set(row.m, list);
  }
  const queues = [...byMed.values()];
  const out: VisualRow[] = [];
  const used = new Set<string>();
  let i = 0;
  while (out.length < max) {
    let added = false;
    for (const q of queues) {
      const row = q[i];
      if (row && !used.has(row.id)) {
        out.push(row);
        used.add(row.id);
        added = true;
        if (out.length >= max) break;
      }
    }
    if (!added) break;
    i += 1;
  }
  if (out.length < 8) {
    for (const id of preferred) {
      const row = byId.get(id);
      if (row?.i && !used.has(row.id)) {
        out.push(row);
        used.add(row.id);
      }
      if (out.length >= max) break;
    }
  }
  return out.slice(0, max);
}

export function asTile(row: VisualRow) {
  return {
    id: row.id,
    t: row.t,
    y: row.y,
    m: row.m,
    i: row.i,
    src: row.src,
    w: row.w,
    f: row.f ?? (row.i ? ("contain" as const) : undefined),
    bg: row.bg,
  };
}
