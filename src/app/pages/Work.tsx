import homeRowsJson from "../../data/home-rows.json";
import type { HomeRows } from "@/lib/archive";
import { Tile } from "../components/Tile";
import { TextTile } from "../components/TextTile";
import { TileGrid } from "../components/TileGrid";

const home = homeRowsJson as HomeRows;

export function WorkIndexPage() {
  const covers = home.covers ?? [];
  return (
    <main>
      <p className="label page-label">WORK · {covers.length}</p>
      <TileGrid>
        {covers.map((cover, i) =>
          cover.hash && cover.kind ? (
            <Tile
              key={cover.slug}
              id={cover.slug}
              title={cover.label}
              sub={`${cover.years}${cover.years ? " · " : ""}${cover.count.toLocaleString("en-US")}`}
              hash={cover.hash}
              kind={cover.kind}
              to={`/work/${cover.slug}`}
              year={cover.year}
              priority={i < 4}
            />
          ) : (
            <TextTile
              key={cover.slug}
              title={cover.label}
              medium={`${cover.years}${cover.years ? " · " : ""}${cover.count.toLocaleString("en-US")}`}
              to={`/work/${cover.slug}`}
            />
          ),
        )}
      </TileGrid>
    </main>
  );
}
