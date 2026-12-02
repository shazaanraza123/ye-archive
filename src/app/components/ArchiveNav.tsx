import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { MEDIUMS, type WorkIndex } from "@/lib/archive";
import { anchorYear } from "@/lib/works";
import { useJson } from "../useArchive";

function SearchGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" strokeWidth="1" />
      <path d="M9.5 9.5 L12.5 12.5" fill="none" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

const TAIL = [
  { label: "UNREALIZED", to: "/unrealized" },
  { label: "PEOPLE", to: "/people" },
  { label: "TIME", to: "/time" },
  { label: "ABOUT", to: "/about" },
] as const;

function onPath(to: string, pathname: string) {
  if (to === "/archive") return pathname === "/archive" || pathname.startsWith("/archive/");
  if (to === "/work") return pathname === "/work" || pathname.startsWith("/work/");
  if (to === "/medium") return pathname === "/medium" || pathname.startsWith("/medium/");
  if (to === "/people") return pathname === "/people" || pathname.startsWith("/people/");
  if (to === "/time") return pathname === "/time" || pathname.startsWith("/year/");
  return pathname === to;
}

export function showRail(pathname: string) {
  if (pathname === "/") return true;
  if (pathname === "/archive" || pathname.startsWith("/archive/")) return true;
  if (pathname === "/work" || pathname.startsWith("/work/")) return true;
  if (pathname === "/medium" || pathname.startsWith("/medium/")) return true;
  return false;
}

function Groups({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const data = useJson<{ works: WorkIndex[] }>("/index/projects.json");
  const works = [...(data?.works ?? [])].sort((a, b) => {
    const ay = anchorYear(a.years) ?? 9999;
    const by = anchorYear(b.years) ?? 9999;
    return ay - by || a.label.localeCompare(b.label);
  });

  return (
    <>
      <div className="rail__group">
        <div className="label label--ink rail__label">WORK</div>
        {works.map((work) => (
          <NavLink
            key={work.slug}
            to={`/work/${work.slug}`}
            className={pathname === `/work/${work.slug}` ? "is-on" : ""}
            onClick={onNavigate}
          >
            {work.label}
          </NavLink>
        ))}
      </div>
      <div className="rail__group">
        <div className="label label--ink rail__label">MEDIUM</div>
        {MEDIUMS.map((medium) => (
          <NavLink
            key={medium.slug}
            to={`/medium/${medium.slug}`}
            className={pathname === `/medium/${medium.slug}` || pathname.startsWith(`/medium/${medium.slug}/`) ? "is-on" : ""}
            onClick={onNavigate}
          >
            {medium.domain}
          </NavLink>
        ))}
      </div>
      <div className="rail__group">
        {TAIL.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={onPath(item.to, pathname) ? "is-on" : ""}
            onClick={onNavigate}
          >
            {item.label}
          </NavLink>
        ))}
      </div>
    </>
  );
}

export function ArchiveRail() {
  const { pathname } = useLocation();
  return (
    <aside className="rail" aria-label="Archive index">
      <Groups pathname={pathname} />
    </aside>
  );
}

export function ArchiveNav() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);
  const searchOn = pathname === "/search";

  return (
    <>
      <header className="ye-header">
        <NavLink to="/" className="label label--ink ye-header__mark" onClick={() => setMenu(false)}>
          YE ARCHIVE
        </NavLink>
        <nav className="ye-header__desk" aria-label="Archive">
          <NavLink to="/archive" className={`label ${onPath("/archive", pathname) ? "is-on" : ""}`}>
            ARCHIVE
          </NavLink>
          <NavLink to="/work" className={`label ${onPath("/work", pathname) ? "is-on" : ""}`}>
            WORK
          </NavLink>
          <button type="button" className={`label ${searchOn ? "is-on" : ""}`} onClick={() => nav("/search")}>
            SEARCH
          </button>
        </nav>
        <div className="ye-header__mob">
          <button type="button" className="ye-header__glyph" aria-label="Search" onClick={() => nav("/search")}>
            <SearchGlyph />
          </button>
          <button type="button" className="label label--ink" onClick={() => setMenu(true)}>
            MENU
          </button>
        </div>
      </header>
      {menu ? (
        <div className="sheet" role="dialog" aria-label="Menu">
          <button type="button" className="label label--ink sheet__close" onClick={() => setMenu(false)}>
            CLOSE
          </button>
          <div className="sheet__group">
            <Groups pathname={pathname} onNavigate={() => setMenu(false)} />
          </div>
        </div>
      ) : null}
    </>
  );
}
