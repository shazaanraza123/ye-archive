import { createBrowserRouter, Navigate, Outlet } from "react-router";
import { ArchiveShell } from "./ArchiveShell";
import { Entry } from "./pages/Entry";
import { RecordPage } from "./pages/Record";
import { Unrealized } from "./pages/Unrealized";
import { People } from "./pages/People";
import { Person } from "./pages/Person";
import { Medium } from "./pages/Medium";
import { MediumSlug } from "./pages/MediumSlug";
import { Time } from "./pages/Time";
import { Year } from "./pages/Year";
import { WorkIndexPage } from "./pages/Work";
import { WorkSlug } from "./pages/WorkSlug";
import { About } from "./pages/About";
import { DevTiles } from "./pages/DevTiles";
import { ArchiveBrowser } from "./components/ArchiveBrowser";

function Root() {
  return <Outlet />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: ArchiveShell,
    children: [
      { index: true, Component: Entry },
      { path: "archive", Component: ArchivePage },
      {
        path: "archive/field",
        lazy: () => import("./pages/ArchiveField").then((m) => ({ Component: m.ArchiveField })),
      },
      { path: "era/yeezus", element: <Navigate to="/work/yeezus" replace /> },
      { path: "record/:id", Component: RecordPage },
      { path: "music", element: <Navigate to="/medium/music" replace /> },
      { path: "fashion/*", element: <Navigate to="/medium/fashion" replace /> },
      { path: "unrealized", Component: Unrealized },
      { path: "connections", element: <Navigate to="/archive/field" replace /> },
      { path: "people", Component: People },
      { path: "people/:slug", Component: Person },
      { path: "medium", Component: Medium },
      { path: "medium/:slug", Component: MediumSlug },
      { path: "medium/:slug/:type", Component: MediumSlug },
      { path: "time", Component: Time },
      { path: "year/:year", Component: Year },
      { path: "work", Component: WorkIndexPage },
      { path: "work/:slug", Component: WorkSlug },
      { path: "about", Component: About },
      { path: "search", Component: Root },
      ...(import.meta.env.DEV ? [{ path: "dev/tiles", Component: DevTiles }] : []),
    ],
  },
]);

function ArchivePage() {
  return <ArchiveBrowser label="ARCHIVE" />;
}
