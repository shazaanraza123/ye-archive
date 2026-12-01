import threadsFile from "@/data/threads.json";
import type { VisualRow } from "./archive";

export type ThreadDef = {
  slug: string;
  name: string;
  number: number;
  intro: string;
  ids: string[];
};

export const THREADS: ThreadDef[] = (threadsFile as { threads: ThreadDef[] }).threads;

export function threadBySlug(slug: string): ThreadDef | undefined {
  return THREADS.find((t) => t.slug === slug);
}

export function threadsForWork(workSlug: string, workIds: string[]): ThreadDef[] {
  const set = new Set(workIds);
  return THREADS.filter((t) => t.slug === workSlug || t.ids.some((id) => set.has(id)));
}

export function resolveThreadTiles(ids: string[], visual: VisualRow[]): VisualRow[] {
  const byId = new Map(visual.map((v) => [v.id, v]));
  return ids.map((id) => {
    const row = byId.get(id);
    if (row) return row;
    return { id, t: id, y: null, m: "", w: null, i: null };
  });
}
