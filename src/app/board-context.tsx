import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addBoardIds, readBoard, toggleBoardId, writeBoard } from "@/lib/board";

type Ctx = {
  ids: string[];
  count: number;
  has: (id: string) => boolean;
  toggle: (id: string) => boolean;
  addMany: (incoming: string[]) => void;
  toast: string | null;
};

const BoardCtx = createContext<Ctx | null>(null);

export function BoardProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setIds(readBoard().ids);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const toggle = useCallback((id: string) => {
    let added = false;
    setIds((prev) => {
      const next = toggleBoardId(prev, id);
      added = next.added;
      writeBoard({ v: 1, ids: next.ids, updated: new Date().toISOString() });
      return next.ids;
    });
    setToast(added ? "SAVED · VIEW BOARD" : "REMOVED");
    return added;
  }, []);

  const addMany = useCallback((incoming: string[]) => {
    setIds((prev) => {
      const next = addBoardIds(prev, incoming);
      writeBoard({ v: 1, ids: next, updated: new Date().toISOString() });
      return next;
    });
    setToast("SAVED · VIEW BOARD");
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ids,
      count: ids.length,
      has: (id: string) => ids.includes(id),
      toggle,
      addMany,
      toast,
    }),
    [ids, toggle, addMany, toast],
  );

  return <BoardCtx.Provider value={value}>{children}</BoardCtx.Provider>;
}

export function useBoard(): Ctx {
  const ctx = useContext(BoardCtx);
  if (!ctx) throw new Error("useBoard requires BoardProvider");
  return ctx;
}
