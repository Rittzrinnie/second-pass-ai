import { NextResponse } from "next/server";
import { reportHtml } from "@/lib/report/render";
import { getScan } from "@/lib/persist";
import { NOT_FOUND, authorizeScanRequest } from "@/lib/scan-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await authorizeScanRequest(req, id))) return NextResponse.json(NOT_FOUND, { status: 404 });
  const scan = await getScan(id);
  if (!scan) return NextResponse.json(NOT_FOUND, { status: 404 });
  return new NextResponse(reportHtml(scan), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="second-pass-${id}.html"`,
    },
  });
}
