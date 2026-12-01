import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { addBoardIds, moveBoardId, readBoard, toggleBoardId, writeBoard } from "@/lib/board";

type Ctx = {
  ids: string[];
  count: number;
  has: (id: string) => boolean;
  toggle: (id: string) => boolean;
  addMany: (incoming: string[]) => void;
  remove: (id: string) => void;
  reorder: (from: number, to: number) => void;
  clear: () => void;
  undo: () => void;
  toast: string | null;
};

const BoardCtx = createContext<Ctx | null>(null);

export function BoardProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<string[] | null>(null);
  const idsRef = useRef(ids);
  idsRef.current = ids;

  useEffect(() => {
    const next = readBoard().ids;
    idsRef.current = next;
    setIds(next);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const ms = toast.includes("UNDO") ? 5000 : 2400;
    const t = window.setTimeout(() => {
      setToast(null);
      setSnapshot(null);
    }, ms);
    return () => window.clearTimeout(t);
  }, [toast]);

  const persist = useCallback((next: string[]) => {
    idsRef.current = next;
    writeBoard({ v: 1, ids: next, updated: new Date().toISOString() });
    return next;
  }, []);

  const toggle = useCallback((id: string) => {
    const next = toggleBoardId(idsRef.current, id);
    setIds(persist(next.ids));
    setSnapshot(null);
    setToast(next.added ? "SAVED · VIEW BOARD" : "REMOVED");
    return next.added;
  }, [persist]);

  const addMany = useCallback((incoming: string[]) => {
    setIds((prev) => persist(addBoardIds(prev, incoming)));
    setSnapshot(null);
    setToast("SAVED · VIEW BOARD");
  }, [persist]);

  const remove = useCallback((id: string) => {
    setIds((prev) => {
      setSnapshot(prev);
      return persist(prev.filter((x) => x !== id));
    });
    setToast("REMOVED · UNDO");
  }, [persist]);

  const reorder = useCallback((from: number, to: number) => {
    setIds((prev) => persist(moveBoardId(prev, from, to)));
  }, [persist]);

  const clear = useCallback(() => {
    setIds((prev) => {
      setSnapshot(prev);
      return persist([]);
    });
    setToast("CLEARED · UNDO");
  }, [persist]);

  const undo = useCallback(() => {
    setSnapshot((prev) => {
      if (prev) {
        setIds(persist(prev));
      }
      return null;
    });
    setToast(null);
  }, [persist]);

  const value = useMemo<Ctx>(
    () => ({
      ids,
      count: ids.length,
      has: (id: string) => ids.includes(id),
      toggle,
      addMany,
      remove,
      reorder,
      clear,
      undo,
      toast,
    }),
    [ids, toggle, addMany, remove, reorder, clear, undo, toast],
  );

  return <BoardCtx.Provider value={value}>{children}</BoardCtx.Provider>;
}

export function useBoard(): Ctx {
  const ctx = useContext(BoardCtx);
  if (!ctx) throw new Error("useBoard requires BoardProvider");
  return ctx;
}
