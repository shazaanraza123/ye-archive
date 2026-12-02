import { Link } from "react-router";

type Props = {
  title: string;
  medium?: string | null;
  year?: string | null;
  id?: string;
  to?: string;
};

export function TextTile({ title, medium, year, id, to }: Props) {
  const meta = [medium, year].filter(Boolean).join(" · ");
  const body = (
    <span className="tile__box text-tile">
      <span className="text-tile__title">{title}</span>
      {meta ? <span className="text-tile__meta">{meta}</span> : <span />}
    </span>
  );
  const href = to ?? (id ? `/record/${id}` : undefined);
  if (!href) return <div className="tile">{body}</div>;
  return (
    <Link to={href} className="tile">
      {body}
    </Link>
  );
}
