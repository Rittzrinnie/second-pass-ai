import { NextResponse } from "next/server";
import { reportHtml } from "@/lib/report/render";
import { launchBrowser } from "@/lib/scanner/scan";
import { getScan } from "@/lib/persist";
import { NOT_FOUND, authorizeScanRequest } from "@/lib/scan-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await authorizeScanRequest(req, id))) return NextResponse.json(NOT_FOUND, { status: 404 });
  const scan = await getScan(id);
  if (!scan) return NextResponse.json(NOT_FOUND, { status: 404 });
  const browser = await launchBrowser();
  const context = await browser.newContext();
  try {
    // The report is self-contained. Block every network request from the PDF renderer.
    await context.route("**/*", (route) => route.abort());
    const page = await context.newPage();
    await page.setContent(reportHtml(scan), { waitUntil: "load" });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "12mm", bottom: "12mm", left: "12mm", right: "12mm" },
    });
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="second-pass-${id}.pdf"`,
      },
    });
  } finally {
    await context.close();
    await browser.close();
  }
}
