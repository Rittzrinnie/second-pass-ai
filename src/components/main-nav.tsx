"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Scan" },
  { href: "/code", label: "Code" },
  { href: "/sites", label: "Sites" },
  { href: "/settings", label: "Settings" },
  { href: "/sign-in", label: "Sign in" },
  { href: "/about", label: "About" },
];

function current(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/demo/lindenmarkt") return pathname === "/demo/lindenmarkt";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={current(pathname, link.href) ? "page" : undefined}
              className="inline-flex min-h-11 items-center"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
