import fs from "fs";
import path from "path";
import Link from "next/link";
import { DEMO_FIXED_DIR, DEMO_REPO_DIR } from "@/lib/fix/lindenmarkt";
import { sanitizeShopCss, sanitizeShopHtml } from "@/lib/preview";

export function ShopFrame({
  variant,
  paid,
  preview,
}: {
  variant: "broken" | "fixed" | "preview";
  paid?: boolean;
  preview?: { html: string; css: string } | null;
}) {
  const dir = variant === "fixed" ? DEMO_FIXED_DIR : DEMO_REPO_DIR;
  const html =
    variant === "preview"
      ? sanitizeShopHtml(preview?.html ?? "")
      : fs.readFileSync(path.join(dir, "src", "checkout.html"), "utf8");
  const css =
    variant === "preview"
      ? sanitizeShopCss(preview?.css ?? "")
      : fs.readFileSync(path.join(dir, "src", "checkout.css"), "utf8");

  return (
    <main className="shop">
      <p className="demo-banner" role="note">
        <strong>Fake shop for this demo.</strong> Not a real store. Do not enter a real email address or card number.
      </p>
      <h1>{variant === "preview" ? "Lindenmarkt patch preview" : "Lindenmarkt"}</h1>
      <p>
        <Link href="/">Back to scanner</Link>
      </p>
      {variant === "fixed" ? (
        <p>This is the repaired checkout. The broken shop is still at the demo shop address.</p>
      ) : null}
      {variant === "preview" ? (
        <p>This preview renders the approved patch. It does not replace the live demo shop.</p>
      ) : null}
      {paid ? (
        <p role="status">This fake checkout discarded what you typed. Nothing was charged.</p>
      ) : null}
      {variant === "broken" ? <p>Payment was not taken. The messages in the form are part of the planted issues.</p> : null}
      <style dangerouslySetInnerHTML={{ __html: sanitizeShopCss(css) }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </main>
  );
}
