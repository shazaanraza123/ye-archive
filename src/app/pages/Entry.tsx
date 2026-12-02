import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import homeRowsJson from "../../data/home-rows.json";
import type { HomeRows, HomeTile } from "@/lib/archive";
import { EraRow } from "../components/EraRow";
import { Tile } from "../components/Tile";

const home = homeRowsJson as HomeRows;

function TileFrom(tile: HomeTile, priority = false) {
  return (
    <Tile
      key={tile.id}
      id={tile.id}
      title={tile.title}
      year={tile.year}
      sub={tile.sub ?? tile.medium}
      hash={tile.hash}
      kind={tile.kind}
      priority={priority}
    />
  );
}

function WhenVisible({ eager, children }: { eager?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(Boolean(eager));
  useEffect(() => {
    if (on) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setOn(true);
      },
      { rootMargin: "40px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [on]);
  return (
    <div className="when-visible" ref={ref}>
      {on ? children : <div className="era-hold" />}
    </div>
  );
}

export function Entry() {
  return (
    <main>
      <header className="home-title">
        <h1>YE ARCHIVE</h1>
        <p className="label">
          {home.record_count.toLocaleString("en-US")} RECORDS · {home.image_count.toLocaleString("en-US")} WITH IMAGES
        </p>
      </header>
      <EraRow title="SELECTED" href="/archive">
        {home.selected.map((tile, i) => TileFrom(tile, i < 6))}
      </EraRow>
      {home.rows.map((row, i) => (
        <WhenVisible key={row.slug} eager={i === 0}>
          <EraRow title={row.title} meta={row.meta} href={row.href}>
            {row.tiles.map((tile, n) => TileFrom(tile, i === 0 && n < 4))}
          </EraRow>
        </WhenVisible>
      ))}
      <footer className="home-foot label">
        {home.sources.map((source) => (
          <a key={source.name} href={source.url} target="_blank" rel="noreferrer">
            {source.name} {source.count.toLocaleString("en-US")}
          </a>
        ))}
        <Link to="/about">ABOUT</Link>
      </footer>
    </main>
  );
}
