import Link from "next/link";
import { EXPIRED_MESSAGE } from "@/lib/retention";

/** Shown instead of results once a scan is past its retention date. */
export function ExpiredScan() {
  return (
    <main>
      <div className="empty">
        <h1 style={{ fontSize: 24, lineHeight: "32px", margin: "0 0 8px" }}>These results have expired</h1>
        <p>{EXPIRED_MESSAGE}</p>
        <Link className="btn primary" href="/check">
          Start evaluation
        </Link>
      </div>
    </main>
  );
}
