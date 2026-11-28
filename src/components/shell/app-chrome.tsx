"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Mark } from "@/components/shell/mark";

type NavItem = { href: string; label: string; match?: string[] } | { label: string; planned: true };

// Only features the backend supports are links. Planned ones are listed, marked and not clickable (DESIGN.md section 3).
const NAV: NavItem[] = [
  { href: "/overview", label: "Overview" },
  { href: "/check", label: "Website Check", match: ["/check", "/scans"] },
  { href: "/sites", label: "Sites" },
  { label: "Design Check", planned: true },
  { href: "/code", label: "Code Check" },
  { href: "/reports", label: "Reports" },
  { label: "Approvals", planned: true },
  { label: "Integrations", planned: true },
  { href: "/settings", label: "Settings" },
];

/** Pages that bring their own full-bleed layout: the marketing landing and the Lindenmarkt demo shop. */
function isBare(pathname: string) {
  return pathname === "/" || pathname.startsWith("/demo/");
}

function isCurrent(pathname: string, item: { href: string; match?: string[] }) {
  const prefixes = item.match ?? [item.href];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function AppChrome({ children, signedIn }: { children: React.ReactNode; signedIn: boolean }) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const burger = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    firstLink.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        burger.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (isBare(pathname)) return <div id="content">{children}</div>;

  return (
    <div className="shell">
      <button type="button" className={`scrim${open ? " open" : ""}`} aria-hidden="true" tabIndex={-1} onClick={() => setOpen(false)} />
      <aside className={`side${open ? " open" : ""}`} id="app-nav" aria-label="Workspace">
        <Link href="/" className="mark" ref={firstLink}>
          <Mark />
        </Link>
        <nav aria-label="Main">
          <ul>
            {NAV.map((item) =>
              "planned" in item ? (
                <li key={item.label}>
                  <span className="navb" aria-disabled="true">
                    {item.label} <span className="pill plan">Planned</span>
                  </span>
                </li>
              ) : (
                <li key={item.href}>
                  <Link className="navb" href={item.href} aria-current={isCurrent(pathname, item) ? "page" : undefined}>
                    {item.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>
        <div className="side-foot">
          <Link href="/about">About this screening</Link>
        </div>
      </aside>
      <div>
        <header className="topbar">
          <button
            ref={burger}
            type="button"
            className="burger"
            aria-expanded={open}
            aria-controls="app-nav"
            aria-label={open ? "Close navigation" : "Open navigation"}
            onClick={() => setOpen(!open)}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M3 5h14v2H3zm0 4h14v2H3zm0 4h14v2H3z" fill="currentColor" />
            </svg>
          </button>
          <span className="spacer" />
          {signedIn ? (
            <Link className="btn quiet sm" href="/settings">
              Workspace
            </Link>
          ) : (
            <Link className="btn quiet sm" href="/sign-in">
              Sign in
            </Link>
          )}
          <Link className="btn primary sm" href="/check">
            New evaluation
          </Link>
        </header>
        <div id="content" className="shell-main">
          {children}
          <footer className="shell-foot">
            Second Pass screens pages automatically for common barriers. It does not confirm conformance and is not legal advice.
          </footer>
        </div>
      </div>
    </div>
  );
}
