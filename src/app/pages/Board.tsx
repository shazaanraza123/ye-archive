import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import home from "@/data/home.generated.json";
import { loadRecord, loadVisualIndex, type VisualRow } from "@/lib/archive";
import { parseShareIds, sharePath } from "@/lib/board";
import { asTile } from "@/lib/work";
import { useBoard } from "../board-context";
import { Tile, type TileData } from "../components/Tile";

export function BoardPage() {
  const board = useBoard();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const sharedIds = useMemo(() => parseShareIds(params.get("ids")), [params]);
  const shared = sharedIds.length > 0;
  const displayIds = shared ? sharedIds : board.ids;
  const [visual, setVisual] = useState<VisualRow[] | null>(null);
  const [extra, setExtra] = useState<Record<string, TileData>>({});
  const [confirmClear, setConfirmClear] = useState(false);
  const [copied, setCopied] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [canDrag, setCanDrag] = useState(false);

  useEffect(() => {
    setCanDrag(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    let alive = true;
    loadVisualIndex().then((rows) => {
      if (alive) setVisual(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!visual) return;
    const missing = displayIds.filter((id) => !visual.some((v) => v.id === id) && !extra[id]);
    if (!missing.length) return;
    let alive = true;
    Promise.all(missing.map((id) => loadRecord(id))).then((rows) => {
      if (!alive) return;
      const map: Record<string, TileData> = {};
      for (const rec of rows) {
        if (!rec) continue;
        map[rec.id] = {
          id: rec.id,
          t: rec.title,
          y: rec.year,
          m: rec.domain.toLowerCase(),
          i: rec.images.find((img) => img.local_path)?.local_path ?? rec.images.find((img) => img.hash)?.hash ?? null,
          src: rec.source?.name,
          w: rec.work_slug ?? null,
        };
      }
      setExtra((prev) => ({ ...prev, ...map }));
    });
    return () => {
      alive = false;
    };
  }, [displayIds, visual, extra]);

  const byId = useMemo(() => new Map((visual ?? []).map((v) => [v.id, v])), [visual]);

  const tiles = useMemo<TileData[]>(() => {
    return displayIds.map((id) => {
      const v = byId.get(id);
      if (v) return asTile(v);
      return extra[id] ?? { id, t: id, y: null, m: "" };
    });
  }, [byId, displayIds, extra]);

  async function share() {
    const url = `${window.location.origin}${sharePath(displayIds)}`;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copy board link", url);
    }
  }

  function saveAll() {
    board.addMany(sharedIds);
    nav("/board", { replace: true });
  }

  const suggestions = home.wall.slice(0, 12);

  return (
    <main className="board-page">
      <header className="board-page__head">
        <p className="meta">
          Board
          {displayIds.length ? ` · ${displayIds.length}` : ""}
          {shared ? " · shared" : ""}
        </p>
        {displayIds.length ? (
          <div className="board-page__actions">
            {shared ? (
              <button type="button" onClick={saveAll}>
                Save all to my board
              </button>
            ) : (
              <>
                <button type="button" onClick={share}>
                  {copied ? "Copied" : "Share"}
                </button>
                {confirmClear ? (
                  <>
                    <button type="button" onClick={() => { board.clear(); setConfirmClear(false); }}>
                      Confirm
                    </button>
                    <button type="button" onClick={() => setConfirmClear(false)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmClear(true)}>
                    Clear
                  </button>
                )}
              </>
            )}
          </div>
        ) : null}
      </header>

      {shared ? (
        <p className="board-page__banner meta">
          Read-only share. Save all to my board to keep and reorder these records.
        </p>
      ) : null}

      {!displayIds.length ? (
        <section className="board-page__empty">
          <p className="meta meta-ink">Nothing saved yet</p>
          <p className="meta">Long-press a tile or use Save on a record.</p>
          <h2 className="meta meta-ink" style={{ marginTop: 32 }}>
            Suggestions
          </h2>
          <div className="wall" aria-label="Suggested records">
            {suggestions.map((tile) => (
              <Tile key={tile.id} tile={tile} />
            ))}
          </div>
        </section>
      ) : (
        <section className="wall board-page__wall" aria-label="Saved records">
          {tiles.map((tile, i) => (
            <div
              key={tile.id}
              className={`board-page__item${drag === i ? " is-drag" : ""}`}
              draggable={!shared && canDrag}
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag != null) board.reorder(drag, i);
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
            >
              <Tile tile={tile} saveable={!shared} />
              {!shared ? (
                <button type="button" className="board-page__rm" onClick={() => board.remove(tile.id)}>
                  Remove
                </button>
              ) : null}
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
