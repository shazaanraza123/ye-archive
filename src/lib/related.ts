import type { PackedRecord, VisualRow } from "./archive";

export type { VisualRow };

export type RelatedGroup = {
  key: "same-work-other-medium" | "documented" | "same-work" | "same-year";
  label: string;
  rows: VisualRow[];
};

const CAP = 12;

export function relatedGroups(rec: PackedRecord, visual: VisualRow[]): RelatedGroup[] {
  const used = new Set<string>([rec.id]);
  const medium = rec.domain.toLowerCase();
  const work = rec.work_slug ?? null;
  const year = rec.year;
  const byId = new Map(visual.map((v) => [v.id, v]));

  const take = (rows: VisualRow[]) => {
    const out: VisualRow[] = [];
    for (const row of rows) {
      if (used.has(row.id)) continue;
      used.add(row.id);
      out.push(row);
      if (out.length >= CAP) break;
    }
    return out;
  };

  const sameWorkOther = work
    ? take(visual.filter((v) => v.w === work && v.m !== medium && v.i))
    : [];

  const documented: VisualRow[] = [];
  for (const id of rec.related_records) {
    if (used.has(id) || documented.length >= CAP) continue;
    const row = byId.get(id);
    if (!row) continue;
    used.add(id);
    documented.push(row);
  }

  const sameWork = work ? take(visual.filter((v) => v.w === work && v.i)) : [];
  const sameYear = year
    ? take(visual.filter((v) => v.y === year && v.i && v.w !== work))
    : [];

  return [
    { key: "same-work-other-medium", label: "SAME WORK · OTHER MEDIUM", rows: sameWorkOther },
    { key: "documented", label: "DOCUMENTED LINK", rows: documented },
    { key: "same-work", label: "SAME WORK", rows: sameWork },
    { key: "same-year", label: "SAME YEAR", rows: sameYear },
  ];
}
