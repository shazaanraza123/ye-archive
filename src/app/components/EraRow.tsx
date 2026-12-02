import type { ReactNode } from "react";
import { Link } from "react-router";

type Props = {
  title: string;
  meta?: string;
  href?: string;
  children: ReactNode;
};

export function EraRow({ title, meta, href, children }: Props) {
  return (
    <section className="era">
      <header className="era__head">
        <h2 className="label era__title">{title}</h2>
        <p className="label era__meta">{meta ?? ""}</p>
        {href ? (
          <Link className="label era__all" to={href}>
            VIEW ALL
          </Link>
        ) : (
          <span />
        )}
      </header>
      <div className="era__row">{children}</div>
    </section>
  );
}
