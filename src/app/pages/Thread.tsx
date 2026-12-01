import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { loadRecord, loadVisualIndex, type PackedRecord, type VisualRow } from "@/lib/archive";
import { resolveThreadTiles, threadBySlug } from "@/lib/threads";
import { asTile } from "@/lib/work";
import { useBoard } from "../board-context";
import { ThreadGraph } from "../components/ThreadGraph";
import { Tile } from "../components/Tile";

export function ThreadPage() {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "graph" ? "graph" : "grid";
  const thread = threadBySlug(slug);
  const board = useBoard();
  const [visual, setVisual] = useState<VisualRow[] | null>(null);
  const [packed, setPacked] = useState<Record<string, PackedRecord>>({});
  const [related, setRelated] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let alive = true;
    loadVisualIndex().then((rows) => {
      if (alive) setVisual(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  const tiles = useMemo(() => {
    const base = thread && visual ? resolveThreadTiles(thread.ids, visual) : [];
    return base.map((row) => {
      const rec = packed[row.id];
      if (!rec) return row;
      return {
        ...row,
        t: rec.title || row.t,
        y: rec.year ?? row.y,
        m: (rec.domain || row.m).toLowerCase(),
        w: rec.work_slug ?? row.w,
      };
    });
  }, [thread, visual, packed]);

  useEffect(() => {
    if (!thread) return;
    let alive = true;
    Promise.all(thread.ids.map((id) => loadRecord(id))).then((rows) => {
      if (!alive) return;
      const recs: Record<string, PackedRecord> = {};
      const map: Record<string, string[]> = {};
      for (const rec of rows) {
        if (!rec) continue;
        recs[rec.id] = rec;
        map[rec.id] = rec.related_records ?? [];
      }
      setPacked(recs);
      setRelated(map);
    });
    return () => {
      alive = false;
    };
  }, [thread]);

  if (!thread) {
    return (
      <main className="ye-page">
        <p className="meta">No thread uses that name.</p>
        <Link to="/" className="meta">
          ← Home
        </Link>
      </main>
    );
  }

  const allSaved = thread.ids.every((id) => board.has(id));

  function setView(next: "grid" | "graph") {
    const sp = new URLSearchParams(params);
    if (next === "grid") sp.delete("view");
    else sp.set("view", "graph");
    setParams(sp, { replace: true });
  }

  function saveThread() {
    board.addMany(thread.ids);
  }

  return (
    <main className="thread-page">
      <p className="meta home__count">Thread {String(thread.number).padStart(2, "0")}</p>
      <h1 className="thread-page__name">{thread.name}</h1>
      <p className="thread-page__intro">{thread.intro}</p>
      <div className="thread-page__bar">
        <div className="thread-page__toggle" role="group" aria-label="Thread view">
          <button type="button" className={view === "grid" ? "is-on" : ""} onClick={() => setView("grid")}>
            Grid
          </button>
          <button type="button" className={view === "graph" ? "is-on" : ""} onClick={() => setView("graph")}>
            Graph
          </button>
        </div>
        <button type="button" className="thread-page__save" onClick={saveThread} disabled={allSaved}>
          {allSaved ? "Saved" : "Save thread"}
        </button>
      </div>
      {view === "graph" ? (
        <ThreadGraph tiles={tiles} related={related} order={thread.ids} />
      ) : (
        <section className="wall thread-page__grid" aria-label={thread.name}>
          {tiles.map((tile) => (
            <Tile key={tile.id} tile={asTile(tile)} labeled />
          ))}
        </section>
      )}
    </main>
  );
}
