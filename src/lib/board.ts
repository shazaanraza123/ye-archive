export const BOARD_KEY = "ye-board";
export const BOARD_CAP = 60;

export type BoardState = { v: 1; ids: string[]; updated: string };

function empty(): BoardState {
  return { v: 1, ids: [], updated: new Date().toISOString() };
}

export function readBoard(): BoardState {
  try {
    const raw = localStorage.getItem(BOARD_KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as BoardState;
    if (parsed?.v !== 1 || !Array.isArray(parsed.ids)) return empty();
    return { v: 1, ids: parsed.ids.slice(0, BOARD_CAP), updated: parsed.updated };
  } catch {
    return empty();
  }
}

export function writeBoard(state: BoardState): BoardState {
  const next = { ...state, ids: state.ids.slice(0, BOARD_CAP), updated: new Date().toISOString() };
  try {
    localStorage.setItem(BOARD_KEY, JSON.stringify(next));
  } catch {
    // session-only if storage throws
  }
  return next;
}

export function toggleBoardId(ids: string[], id: string): { ids: string[]; added: boolean } {
  if (ids.includes(id)) return { ids: ids.filter((x) => x !== id), added: false };
  if (ids.length >= BOARD_CAP) return { ids, added: false };
  return { ids: [...ids, id], added: true };
}

export function addBoardIds(ids: string[], incoming: string[]): string[] {
  const next = [...ids];
  for (const id of incoming) {
    if (next.includes(id)) continue;
    if (next.length >= BOARD_CAP) break;
    next.push(id);
  }
  return next;
}

export function moveBoardId(ids: string[], from: number, to: number): string[] {
  if (from === to || from < 0 || to < 0 || from >= ids.length || to >= ids.length) return ids;
  const next = [...ids];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function parseShareIds(raw: string | null): string[] {
  if (!raw) return [];
  return [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, BOARD_CAP);
}

export function sharePath(ids: string[]): string {
  return `/board?ids=${ids.slice(0, BOARD_CAP).join(",")}`;
}
