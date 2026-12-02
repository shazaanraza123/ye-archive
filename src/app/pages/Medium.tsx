import { MEDIUMS, type DomainIndex, type VisualRow } from "@/lib/archive";
import { useJson, useVisualIndex } from "../useArchive";
import { TextTile } from "../components/TextTile";
import { Tile } from "../components/Tile";
import { TileGrid } from "../components/TileGrid";

function coverFor(rows: VisualRow[], domain: string): VisualRow | null {
  const matches = rows.filter((row) => row.m === domain).sort((a, b) => a.id.localeCompare(b.id));
  return matches.find((row) => row.k === "cutout" || row.k === "light") ?? matches[0] ?? null;
}

export function Medium() {
  const data = useJson<{ domains: DomainIndex[] }>("/index/domains.json");
  const visual = useVisualIndex();
  const bySlug = new Map((data?.domains ?? []).map((row) => [row.slug, row]));

  return (
    <main>
      <p className="label page-label">MEDIUM · {MEDIUMS.length}</p>
      {!visual ? <p className="label">LOADING</p> : null}
      <TileGrid>
        {visual
          ? MEDIUMS.map((medium, i) => {
          const info = bySlug.get(medium.slug);
          const count = info?.count ?? 0;
          const cover = coverFor(visual, medium.domain);
          if (!cover) {
            return (
              <TextTile
                key={medium.slug}
                title={medium.domain}
                year={count ? count.toLocaleString("en-US") : null}
                to={`/medium/${medium.slug}`}
              />
            );
          }
          return (
            <Tile
              key={medium.slug}
              id={cover.id}
              title={medium.domain}
              sub={count.toLocaleString("en-US")}
              hash={cover.h}
              kind={cover.k}
              year={cover.y}
              to={`/medium/${medium.slug}`}
              priority={i < 4}
            />
          );
        })
          : null}
      </TileGrid>
    </main>
  );
}
