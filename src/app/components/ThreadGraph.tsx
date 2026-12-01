import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import type { VisualRow } from "@/lib/archive";
import { imgUrl } from "@/lib/img";

type Edge = {
  a: string;
  b: string;
  kind: "documented" | "curator";
  label?: string;
};

type Props = {
  tiles: VisualRow[];
  related: Record<string, string[]>;
  order: string[];
};

export function ThreadGraph({ tiles, related, order }: Props) {
  const [center, setCenter] = useState(tiles[0]?.id ?? "");
  const [narrow, setNarrow] = useState(false);
  const centerNode = tiles.find((t) => t.id === center) ?? tiles[0];

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const apply = () => setNarrow(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const layout = useMemo(() => {
    const others = tiles.filter((t) => t.id !== centerNode?.id);
    const cx = 50;
    const cy = narrow ? 50 : 48;
    const placed: { node: VisualRow; x: number; y: number; center: boolean }[] = [];
    if (centerNode) placed.push({ node: centerNode, x: cx, y: cy, center: true });
    others.forEach((node, i) => {
      const a = (Math.PI * 2 * i) / Math.max(others.length, 1) - Math.PI / 2;
      const radius = narrow ? 34 : 38;
      const yScale = narrow ? 0.9 : 0.84;
      placed.push({
        node,
        x: cx + Math.cos(a) * radius,
        y: cy + Math.sin(a) * radius * yScale,
        center: false,
      });
    });
    return placed;
  }, [centerNode, tiles, narrow]);

  const byId = useMemo(() => new Map(layout.map((p) => [p.node.id, p])), [layout]);

  const edges = useMemo<Edge[]>(() => {
    const ids = new Set(tiles.map((t) => t.id));
    const documented: Edge[] = [];
    const seen = new Set<string>();
    const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    for (const id of ids) {
      for (const other of related[id] ?? []) {
        if (!ids.has(other) || other === id) continue;
        const k = key(id, other);
        if (seen.has(k)) continue;
        seen.add(k);
        documented.push({ a: id, b: other, kind: "documented" });
      }
    }
    const curator: Edge[] = [];
    for (let i = 0; i < order.length - 1; i++) {
      const a = order[i];
      const b = order[i + 1];
      if (!ids.has(a) || !ids.has(b)) continue;
      const k = key(a, b);
      if (seen.has(k)) continue;
      seen.add(k);
      curator.push({ a, b, kind: "curator", label: "CURATOR" });
    }
    return [...documented, ...curator];
  }, [order, related, tiles]);

  return (
    <div className="graph thread-graph">
      <svg className="graph__svg" aria-hidden="true">
        {edges.map((e) => {
          const a = byId.get(e.a);
          const b = byId.get(e.b);
          if (!a || !b) return null;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <g key={`${e.kind}-${e.a}-${e.b}`}>
              <line
                x1={`${a.x}%`}
                y1={`${a.y}%`}
                x2={`${b.x}%`}
                y2={`${b.y}%`}
                stroke={e.kind === "curator" ? "rgba(17,17,16,0.28)" : "rgba(17,17,16,0.4)"}
                strokeWidth="1"
                strokeDasharray={e.kind === "curator" ? "4 6" : undefined}
              />
              {e.label && !narrow ? (
                <text className="graph__edge-label" x={`${mx}%`} y={`${my}%`} textAnchor="middle" dy="-4">
                  {e.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {layout.map(({ node, x, y, center: isC }) => {
        const src = node.i ? imgUrl("", 400, node.i) : null;
        return (
          <button
            key={node.id}
            type="button"
            className={`graph__node ${isC ? "is-center" : ""}`}
            style={{ left: `${x}%`, top: `${y}%` }}
            onClick={() => setCenter(node.id)}
          >
            {src ? <img src={src} alt="" /> : <span className="graph__node-type">{node.t}</span>}
            <div className="meta meta-ink">{node.m || node.t}</div>
          </button>
        );
      })}
      {centerNode ? (
        <div className="graph__center-label">
          <p className="meta meta-ink">{centerNode.t}</p>
          <p className="meta">
            Solid: documented related_records. Dashed, labeled CURATOR: a choice on this thread, not a
            documented fact.{" "}
            <Link to={`/record/${centerNode.id}`}>Open record →</Link>
          </p>
        </div>
      ) : null}
    </div>
  );
}
