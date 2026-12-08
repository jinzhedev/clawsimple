export type MacBillingType = "daily_monthly" | "monthly" | "hourly_monthly";

export interface MacMiniProvider {
  slug: string;
  name: string;
  officialUrl: string;
  allowedAffiliateHosts: readonly string[];
  affiliateEnvVar: string;
  hardware: string;
  priceSummary: string;
  billingType: MacBillingType;
  region: string;
  hasPublicAffiliateProgram: boolean;
}

export interface PublicMacMiniProvider {
  slug: string;
  name: string;
  hardware: string;
  priceSummary: string;
  billingType: MacBillingType;
  region: string;
  isAffiliate: boolean;
}

export const MAC_MINI_PROVIDERS: readonly MacMiniProvider[] = [
  {
    slug: "macly",
    name: "Macly",
    officialUrl: "https://macly.io/pricing",
    allowedAffiliateHosts: ["macly.io", "www.macly.io"],
    affiliateEnvVar: "MAC_AFFILIATE_MACLY_URL",
    hardware: "Apple M4 · 16 GB · 256 GB SSD",
    priceSummary: "$14.99/day · $49.99/wk · $119.99/mo · $1,199.99/yr",
    billingType: "daily_monthly",
    region: "Dedicated bare-metal",
    hasPublicAffiliateProgram: true,
  },
  {
    slug: "myremotemac",
    name: "My Remote Mac",
    officialUrl: "https://myremotemac.com/",
    allowedAffiliateHosts: ["myremotemac.com", "www.myremotemac.com"],
    affiliateEnvVar: "MAC_AFFILIATE_MYREMOTEMAC_URL",
    hardware: "Apple M4 / M6 dedicated",
    priceSummary: "$14/day · $85/mo (M4) · $149/mo (M6)",
    billingType: "daily_monthly",
    region: "US / Dedicated",
    hasPublicAffiliateProgram: false,
  },
  {
    slug: "macminivault",
    name: "Mac Mini Vault",
    officialUrl: "https://www.macminivault.com/",
    allowedAffiliateHosts: ["macminivault.com", "www.macminivault.com"],
    affiliateEnvVar: "MAC_AFFILIATE_MACMINIVAULT_URL",
    hardware: "M1–M6 dedicated or colocation",
    priceSummary: "From $54.99/mo (dedicated) · $59.99/mo (colo)",
    billingType: "monthly",
    region: "US (Milwaukee / Phoenix)",
    hasPublicAffiliateProgram: true,
  },
  {
    slug: "hostmyapple",
    name: "HostMyApple",
    officialUrl: "https://www.hostmyapple.com/",
    allowedAffiliateHosts: [
      "hostmyapple.com",
      "www.hostmyapple.com",
      "portal.hostmyapple.com",
    ],
    affiliateEnvVar: "MAC_AFFILIATE_HOSTMYAPPLE_URL",
    hardware: "macOS VPS & Dedicated Mac",
    priceSummary: "From $24.99/mo (macOS VPS)",
    billingType: "monthly",
    region: "US",
    hasPublicAffiliateProgram: true,
  },
  {
    slug: "macrent",
    name: "MacRent",
    officialUrl: "https://macrent.cloud/",
    allowedAffiliateHosts: ["macrent.cloud", "www.macrent.cloud"],
    affiliateEnvVar: "MAC_AFFILIATE_MACRENT_URL",
    hardware: "Apple M4 / M6 bare-metal",
    priceSummary: "$15/day · $179/mo",
    billingType: "daily_monthly",
    region: "Dedicated bare-metal",
    hasPublicAffiliateProgram: false,
  },
  {
    slug: "oakhost",
    name: "OakHost",
    officialUrl: "https://www.oakhost.net/pricing",
    allowedAffiliateHosts: ["oakhost.net", "www.oakhost.net"],
    affiliateEnvVar: "MAC_AFFILIATE_OAKHOST_URL",
    hardware: "Apple Silicon Mac mini",
    priceSummary: "1-week trial · recurring monthly (EU)",
    billingType: "monthly",
    region: "Germany (EU)",
    hasPublicAffiliateProgram: false,
  },
  {
    slug: "scaleway",
    name: "Scaleway",
    officialUrl: "https://www.scaleway.com/en/apple-silicon/",
    allowedAffiliateHosts: ["scaleway.com", "www.scaleway.com"],
    affiliateEnvVar: "MAC_AFFILIATE_SCALEWAY_URL",
    hardware: "Apple M4 bare-metal",
    priceSummary: "~€0.22/hr (24h min) · ~€149/mo",
    billingType: "hourly_monthly",
    region: "Paris (EU)",
    hasPublicAffiliateProgram: false,
  },
];

function isHostAllowed(
  hostname: string,
  allowedHosts: readonly string[],
): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  return allowedHosts.some((allowed) => {
    const candidate = allowed.toLowerCase().replace(/\.$/, "");
    return normalized === candidate || normalized.endsWith(`.${candidate}`);
  });
}

function withUtmParams(officialUrl: string): string {
  const url = new URL(officialUrl);
  url.searchParams.set("utm_source", "clawsimple");
  url.searchParams.set("utm_medium", "cloud_mac_mini_guide");
  url.searchParams.set("utm_campaign", "openclaw_mac_pilot");
  return url.toString();
}

export function resolveMacProviderUrl(
  slug: string,
  env: Record<string, string | undefined> = process.env,
): { url: string; isAffiliate: boolean; provider: MacMiniProvider } | null {
  const normalizedSlug = slug.trim().toLowerCase();
  const provider = MAC_MINI_PROVIDERS.find(
    (item) => item.slug === normalizedSlug,
  );
  if (!provider) return null;

  const rawOverride = env[provider.affiliateEnvVar]?.trim();
  if (rawOverride) {
    try {
      const parsed = new URL(rawOverride);
      if (
        parsed.protocol === "https:" &&
        !parsed.username &&
        !parsed.password &&
        isHostAllowed(parsed.hostname, provider.allowedAffiliateHosts)
      ) {
        return {
          url: parsed.toString(),
          isAffiliate: true,
          provider,
        };
      }
    } catch {
      // Fall through to official URL with UTM tracking when override is malformed.
    }
  }

  return {
    url: withUtmParams(provider.officialUrl),
    isAffiliate: false,
    provider,
  };
}

export function getPublicMacProviders(
  env: Record<string, string | undefined> = process.env,
): PublicMacMiniProvider[] {
  return MAC_MINI_PROVIDERS.map((provider) => {
    const resolved = resolveMacProviderUrl(provider.slug, env);
    return {
      slug: provider.slug,
      name: provider.name,
      hardware: provider.hardware,
      priceSummary: provider.priceSummary,
      billingType: provider.billingType,
      region: provider.region,
      isAffiliate: resolved?.isAffiliate ?? false,
    };
  });
}
