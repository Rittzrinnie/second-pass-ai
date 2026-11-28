import type { Metadata } from "next";
import Link from "next/link";
import { MainNav } from "@/components/main-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Second Pass",
    template: "%s · Second Pass",
  },
  description:
    "Automated accessibility screening for designers and front-end developers. Not a legal assessment or a BFSG certificate.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <header className="mx-auto w-full max-w-3xl px-4 pt-6">
          <p className="m-0 text-xl font-bold">
            <Link href="/">Second Pass</Link>
          </p>
          <p className="m-0 mt-1">Automated accessibility screening for design and front-end teams.</p>
          <MainNav />
        </header>
        <div id="content" className="mx-auto w-full max-w-3xl px-4 py-6">
          {children}
        </div>
        <footer className="mx-auto w-full max-w-3xl px-4 pb-10">
          <p>
            <Link href="/about">About this screening</Link>
          </p>
          <p>Second Pass screens pages automatically. It does not certify BFSG or EAA conformance.</p>
        </footer>
      </body>
    </html>
  );
}
