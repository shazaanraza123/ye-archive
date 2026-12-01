import { lazy } from "react";
import { createBrowserRouter, Navigate, Outlet, useParams } from "react-router";
import { ArchiveShell } from "./ArchiveShell";
import { Home } from "./pages/Home";
import { BoardPage } from "./pages/Board";
import { ThreadPage } from "./pages/Thread";
import { EraYeezus } from "./pages/EraYeezus";
import { RecordPage } from "./pages/Record";
import { Connections } from "./pages/Connections";
import { WorkIndexPage } from "./pages/Work";
import { WorkSlug } from "./pages/WorkSlug";

const ArchivePage = lazy(() => import("./pages/Archive").then((m) => ({ default: m.ArchivePage })));

function Root() {
  return <Outlet />;
}

function YearRedirect() {
  const { year = "" } = useParams();
  return <Navigate to={`/archive?y=${encodeURIComponent(year)}`} replace />;
}

function MediumRedirect() {
  const { slug = "" } = useParams();
  return <Navigate to={`/archive?m=${encodeURIComponent(slug)}`} replace />;
}

function PersonRedirect() {
  const { slug = "" } = useParams();
  return <Navigate to={`/archive?p=${encodeURIComponent(slug)}`} replace />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: ArchiveShell,
    children: [
      { index: true, Component: Home },
      { path: "board", Component: BoardPage },
      { path: "thread/:slug", Component: ThreadPage },
      { path: "archive", Component: ArchivePage },
      { path: "era/yeezus", Component: EraYeezus },
      { path: "record", element: <Navigate to="/record/yetracker-3b678731de5e1b3a" replace /> },
      { path: "record/:id", Component: RecordPage },
      { path: "music", element: <Navigate to="/archive?m=music" replace /> },
      { path: "fashion/*", element: <Navigate to="/archive?m=fashion" replace /> },
      { path: "unrealized", element: <Navigate to="/archive?s=unrealized" replace /> },
      { path: "connections", Component: Connections },
      { path: "people", element: <Navigate to="/archive" replace /> },
      { path: "people/:slug", Component: PersonRedirect },
      { path: "medium", element: <Navigate to="/archive" replace /> },
      { path: "medium/:slug", Component: MediumRedirect },
      { path: "medium/:slug/:type", Component: MediumRedirect },
      { path: "time", element: <Navigate to="/archive?mode=index" replace /> },
      { path: "year/:year", Component: YearRedirect },
      { path: "work", Component: WorkIndexPage },
      { path: "work/:slug", Component: WorkSlug },
      { path: "search", Component: Root },
    ],
  },
]);
