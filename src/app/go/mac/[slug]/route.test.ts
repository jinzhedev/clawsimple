// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const intlProxyMock = vi.hoisted(() =>
  vi.fn(
    (request: NextRequest) =>
      new Response(null, {
        status: 307,
        headers: { location: `/en${request.nextUrl.pathname}` },
      }),
  ),
);

vi.mock("next-intl/middleware", () => ({
  default: () => intlProxyMock,
}));

import { config, proxy } from "@/proxy";
import { GET } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /go/mac/[slug]", () => {
  it("redirects 302 with noindex and no-store headers to UTM official URL", async () => {
    const req = new NextRequest("http://localhost:3000/go/mac/macly");
    const res = await GET(req, { params: Promise.resolve({ slug: "macly" }) });

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("https://macly.io/pricing");
    expect(res.headers.get("location")).toContain("utm_source=clawsimple");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("uses affiliate env override when valid", async () => {
    vi.stubEnv("MAC_AFFILIATE_MACLY_URL", "https://macly.io/?ref=pilot99");
    const req = new NextRequest("http://localhost:3000/go/mac/macly");
    const res = await GET(req, { params: Promise.resolve({ slug: "macly" }) });

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://macly.io/?ref=pilot99");
  });

  it("returns 404 for unknown provider slug", async () => {
    const req = new NextRequest("http://localhost:3000/go/mac/not-a-host");
    const res = await GET(req, {
      params: Promise.resolve({ slug: "not-a-host" }),
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Provider not found" });
  });

  it("bypasses next-intl locale redirect in root proxy", async () => {
    intlProxyMock.mockClear();
    const req = new NextRequest("http://localhost:3000/go/mac/macly");
    const res = await proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(intlProxyMock).not.toHaveBeenCalled();

    const regex = new RegExp(`^${config.matcher[1]}$`);
    expect(regex.test("/go/mac/macly")).toBe(false);
    expect(regex.test("/go")).toBe(false);
    expect(regex.test("/en/cloud-mac-mini")).toBe(true);
  });
});
