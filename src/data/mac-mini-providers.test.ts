import { describe, expect, it } from "vitest";
import {
  getPublicMacProviders,
  resolveMacProviderUrl,
} from "./mac-mini-providers";

describe("mac-mini-providers", () => {
  it("falls back to official URL with UTM params when no affiliate env var is set", () => {
    const resolved = resolveMacProviderUrl("macly", {});
    expect(resolved).not.toBeNull();
    expect(resolved?.isAffiliate).toBe(false);
    expect(resolved?.url).toContain("https://macly.io/pricing");
    expect(resolved?.url).toContain("utm_source=clawsimple");
    expect(resolved?.url).toContain("utm_medium=cloud_mac_mini_guide");
  });

  it("uses valid HTTPS affiliate override on allowlisted provider domain", () => {
    const resolved = resolveMacProviderUrl("macly", {
      MAC_AFFILIATE_MACLY_URL: "https://macly.io/?ref=clawsimple-test",
    });
    expect(resolved?.isAffiliate).toBe(true);
    expect(resolved?.url).toBe("https://macly.io/?ref=clawsimple-test");
  });

  it("allows subdomains on allowlisted provider host", () => {
    const resolved = resolveMacProviderUrl("hostmyapple", {
      MAC_AFFILIATE_HOSTMYAPPLE_URL:
        "https://portal.hostmyapple.com/aff.php?aff=123",
    });
    expect(resolved?.isAffiliate).toBe(true);
    expect(resolved?.url).toBe(
      "https://portal.hostmyapple.com/aff.php?aff=123",
    );
  });

  it("rejects non-HTTPS or non-allowlisted override URLs to prevent open redirects", () => {
    const httpOverride = resolveMacProviderUrl("macly", {
      MAC_AFFILIATE_MACLY_URL: "http://macly.io/?ref=abc",
    });
    expect(httpOverride?.isAffiliate).toBe(false);
    expect(httpOverride?.url).toContain("https://macly.io/pricing");

    const evilHost = resolveMacProviderUrl("macly", {
      MAC_AFFILIATE_MACLY_URL: "https://evil.example.com/?ref=abc",
    });
    expect(evilHost?.isAffiliate).toBe(false);
    expect(evilHost?.url).toContain("https://macly.io/pricing");
  });

  it("returns null for unknown provider slug", () => {
    expect(resolveMacProviderUrl("unknown-host", {})).toBeNull();
  });

  it("exposes client-safe public providers without leaking raw override URLs", () => {
    const providers = getPublicMacProviders({
      MAC_AFFILIATE_MACLY_URL: "https://macly.io/?ref=secret-partner",
    });
    const macly = providers.find((item) => item.slug === "macly");
    expect(macly).toBeDefined();
    expect(macly?.isAffiliate).toBe(true);
    expect(JSON.stringify(providers)).not.toContain("secret-partner");
  });
});
