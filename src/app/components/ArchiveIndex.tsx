import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { imgUrl } from "@/lib/img";
import type { TextRow } from "@/lib/archive-query";

const ROW = 44;

export function ArchiveIndex({
  rows,
  workNames,
}: {
  rows: TextRow[];
  workNames: Record<string, string>;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    setScrollMargin(listRef.current?.offsetTop ?? 0);
  }, [rows.length]);
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => ROW,
    overscan: 16,
    scrollMargin,
  });

  return (
    <div ref={listRef} className="arch-index" role="list">
      <div style={{ height: virtualizer.getTotalSize(), position: "relative", width: "100%" }}>
        {virtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index];
          if (!row) return null;
          const thumb = row.i ? imgUrl("", 400, row.i) : null;
          const work = (row.w && workNames[row.w]) || "";
          const alt = [row.t, row.y, row.m].filter(Boolean).join(" · ");
          return (
            <Link
              key={row.id}
              to={`/record/${row.id}`}
              id={`rec-${row.id}`}
              className="arch-index__row"
              aria-label={alt}
              role="listitem"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: `${item.size}px`,
                transform: `translateY(${item.start - scrollMargin}px)`,
              }}
            >
              <span className="arch-index__thumb" aria-hidden="true">
                {thumb ? <img src={thumb} alt="" loading="lazy" /> : null}
              </span>
              <span className="arch-index__title">{row.t}</span>
              <span className="arch-index__meta">{work}</span>
              <span className="arch-index__meta">{row.ty}</span>
              <span className="arch-index__meta">{row.y ?? "—"}</span>
              <span className="arch-index__meta">{row.s}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
