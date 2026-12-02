import { Navigate } from "react-router";
import type { VisualRow } from "@/lib/archive";
import { useVisualIndex } from "../useArchive";
import { TextTile } from "../components/TextTile";
import { Tile } from "../components/Tile";
import { TileGrid } from "../components/TileGrid";

function take(rows: VisualRow[], kind: VisualRow["k"] | "lightish", n: number) {
  return rows
    .filter((row) => (kind === "lightish" ? row.k === "light" || row.k === "cutout" : row.k === kind))
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, n);
}

export function DevTiles() {
  const visual = useVisualIndex();
  if (!import.meta.env.DEV) return <Navigate to="/" replace />;
  const rows = visual ?? [];
  const light = take(rows, "lightish", 10);
  const photo = take(rows, "photo", 10);
  const dark = take(rows, "dark", 5);

  return (
    <main>
      <p className="label page-label">TILES</p>
      {!visual ? <p className="label">LOADING</p> : null}
      <TileGrid>
        {light.map((row) => (
          <Tile key={row.id} id={row.id} title={row.t} year={row.y} sub={row.k} hash={row.h} kind={row.k} />
        ))}
        {photo.map((row) => (
          <Tile key={row.id} id={row.id} title={row.t} year={row.y} sub={row.k} hash={row.h} kind={row.k} />
        ))}
        {dark.map((row) => (
          <Tile key={row.id} id={row.id} title={row.t} year={row.y} sub={row.k} hash={row.h} kind={row.k} />
        ))}
        {["TEXT ONE", "TEXT TWO", "TEXT THREE", "TEXT FOUR", "TEXT FIVE"].map((title, i) => (
          <TextTile key={title} title={title} medium="MUSIC" year={String(2004 + i)} />
        ))}
      </TileGrid>
    </main>
  );
}
