import curatedJson from "../data/curated.json";
import type { FigmaItem, PackedRecord } from "./archive";

type CuratedFile = {
  figma: FigmaItem[];
  glow: { primary_id: string; records: PackedRecord[] };
  yeezus_domains: Record<string, { id: string }[]>;
};

const curated = curatedJson as CuratedFile;

export { curated };

export function figmaScreen(screen: string): FigmaItem[] {
  return curated.figma.filter((item) => item.screen === screen);
}

export function packedById(id: string): PackedRecord | null {
  for (const item of curated.figma) {
    if (item.record_id === id && item.record) return item.record;
  }
  return curated.glow.records.find((row) => row.id === id) ?? null;
}
