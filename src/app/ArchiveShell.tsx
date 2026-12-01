import { Suspense, useEffect } from "react";
import { Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { BoardProvider } from "./board-context";
import { ArchiveNav } from "./components/ArchiveNav";
import { SearchOverlay } from "./components/SearchOverlay";

export function ArchiveShell() {
  const loc = useLocation();
  const nav = useNavigate();
  const searchOpen = loc.pathname === "/search";

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        if (!searchOpen) nav("/search");
      }
      if (e.key === "Escape" && searchOpen) {
        nav(-1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, searchOpen]);

  return (
    <BoardProvider>
      <div className="ye">
        <ScrollRestoration
          getKey={(location) =>
            location.pathname === "/archive" ? `ye-arch:${location.search}` : location.pathname + location.search
          }
        />
        <ArchiveNav />
        <Suspense fallback={<p className="meta" style={{ padding: 16 }}>Loading…</p>}>
          <Outlet />
        </Suspense>
        {searchOpen ? <SearchOverlay /> : null}
      </div>
    </BoardProvider>
  );
}
