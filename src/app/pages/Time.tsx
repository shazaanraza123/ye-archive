import type { VisualRow, YearIndex } from "@/lib/archive";
import { useJson, useVisualIndex } from "../useArchive";
import { TextTile } from "../components/TextTile";
import { Tile } from "../components/Tile";
import { TileGrid } from "../components/TileGrid";

function coverFor(rows: VisualRow[], year: string): VisualRow | null {
  const matches = rows.filter((row) => row.y === year).sort((a, b) => a.id.localeCompare(b.id));
  return matches.find((row) => row.k === "cutout" || row.k === "light") ?? matches[0] ?? null;
}

export function Time() {
  const data = useJson<{ years: YearIndex[] }>("/index/years.json");
  const visual = useVisualIndex();
  const years = (data?.years ?? []).filter((row) => /^\d{4}$/.test(row.year));

  return (
    <main>
      <p className="label page-label">TIME · {years.length}</p>
      {!visual ? <p className="label">LOADING</p> : null}
      <TileGrid>
        {visual ? years.map((year, i) => {
          const cover = coverFor(visual, year.year);
          const caption = `${year.year} · ${year.count.toLocaleString("en-US")}`;
          if (!cover) {
            return <TextTile key={year.year} title={caption} to={`/archive?y=${year.year}`} />;
          }
          return (
            <Tile
              key={year.year}
              id={cover.id}
              title={caption}
              hash={cover.h}
              kind={cover.k}
              year={year.year}
              to={`/archive?y=${year.year}`}
              priority={i < 4}
            />
          );
        }) : null}
      </TileGrid>
    </main>
  );
}
