import { useEffect, useState } from "react";
import { Link } from "react-router";
import { thumb, type BgKind } from "@/lib/archive";

type Props = {
  id: string;
  title: string;
  year?: string | null;
  sub?: string;
  hash?: string;
  kind?: BgKind;
  bg?: string;
  size?: 400 | 1200;
  priority?: boolean;
  to?: string;
};

export function Tile({
  id,
  title,
  year,
  sub,
  hash,
  kind = "photo",
  bg,
  size = 400,
  priority = false,
  to,
}: Props) {
  const src = hash ? thumb(hash, size) : undefined;
  const [on, setOn] = useState(false);
  const contain = kind !== "photo";
  const href = to ?? `/record/${id}`;

  useEffect(() => {
    setOn(false);
  }, [src]);

  return (
    <Link to={href} className="tile">
      <span
        className={`tile__box${kind === "dark" ? " tile--dark" : ""}`}
        style={kind === "dark" ? { background: bg || "#111111" } : undefined}
      >
        {src ? (
          <img
            src={src}
            alt={year ? `${title}, ${year}` : title}
            width={size}
            height={size}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            {...(priority ? { fetchpriority: "high" } : { fetchpriority: "auto" })}
            className={`tile__img tile__img--${contain ? "contain" : "cover"}${kind === "light" ? " is-light" : ""}${on || priority ? " is-on" : ""}`}
            onLoad={() => setOn(true)}
            onError={() => setOn(false)}
          />
        ) : null}
      </span>
      <span className="tile__cap caption">
        <span className="tile__title">{title}</span>
        {sub ? <span className="tile__sub">{sub}</span> : null}
      </span>
    </Link>
  );
}
