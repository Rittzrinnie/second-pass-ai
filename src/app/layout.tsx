import type { Metadata } from "next";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import { auth } from "@/auth";
import { AppChrome } from "@/components/shell/app-chrome";
import "./globals.css";

// Self-hosted at build time by next/font: no request to Google from the visitor's browser.
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-instrument-serif", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-jetbrains-mono", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Second Pass",
    template: "%s · Second Pass",
  },
  description:
    "Automated screening for common accessibility barriers based on WCAG 2.1 AA / EN 301 549, for designers and front-end developers. Not legal advice.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth().catch(() => null);
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable} ${mono.variable}`}>
      <body>
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <AppChrome signedIn={Boolean(session?.user)}>{children}</AppChrome>
      </body>
    </html>
  );
}
