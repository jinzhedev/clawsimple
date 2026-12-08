import { NextRequest, NextResponse } from "next/server";
import { resolveMacProviderUrl } from "@/data/mac-mini-providers";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const resolved = resolveMacProviderUrl(slug);
  if (!resolved) {
    return NextResponse.json({ error: "Provider not found" }, { status: 404 });
  }

  return NextResponse.redirect(resolved.url, {
    status: 302,
    headers: {
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "no-store",
    },
  });
}
