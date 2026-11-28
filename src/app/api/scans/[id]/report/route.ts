import { NextResponse } from "next/server";
import { reportHtml } from "@/lib/report/render";
import { getScan } from "@/lib/persist";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const scan = await getScan(id);
  if (!scan) return NextResponse.json({ error: "Scan not found." }, { status: 404 });
  return new NextResponse(reportHtml(scan), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="second-pass-${id}.html"`,
    },
  });
}
