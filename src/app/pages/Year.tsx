import { Navigate, useParams } from "react-router";

export function Year() {
  const { year = "" } = useParams();
  return <Navigate to={`/archive?y=${encodeURIComponent(year)}`} replace />;
}
