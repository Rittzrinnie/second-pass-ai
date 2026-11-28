import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await req.formData().catch(() => undefined);
  const referer = req.headers.get("referer");
  let returnTo = "/demo/lindenmarkt";
  if (referer) {
    try {
      const path = new URL(referer).pathname;
      if (path === "/demo/lindenmarkt" || path === "/demo/lindenmarkt-fixed") returnTo = path;
    } catch {
      returnTo = "/demo/lindenmarkt";
    }
  }
  const dest = new URL(returnTo, req.url);
  dest.searchParams.set("paid", "1");
  return NextResponse.redirect(dest, 303);
}
