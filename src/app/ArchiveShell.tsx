import { useEffect } from "react";
import { Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { ArchiveNav, ArchiveRail, showRail } from "./components/ArchiveNav";
import { SearchOverlay } from "./components/SearchOverlay";

export function ArchiveShell() {
  const loc = useLocation();
  const nav = useNavigate();
  const searchOpen = loc.pathname === "/search";
  const rail = showRail(loc.pathname);
  const bare = loc.pathname === "/archive/field";

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        if (!searchOpen) nav("/search");
      }
      if (e.key === "Escape" && searchOpen) nav(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, searchOpen]);

  return (
    <div className="ye">
      <ScrollRestoration />
      <ArchiveNav />
      <div className={rail ? "ye-body has-rail" : "ye-body"}>
        {rail ? <ArchiveRail /> : null}
        <div className="ye-main">{bare ? <Outlet /> : <div className="ye-wrap"><Outlet /></div>}</div>
      </div>
      {searchOpen ? <SearchOverlay /> : null}
    </div>
  );
}
