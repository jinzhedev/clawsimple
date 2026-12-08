import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { sendEmail } from "@/lib/email/mailer";
import { locales } from "@/lib/i18n/config";
import { normalizeSupportIp } from "@/lib/support/rate-limit";

const VALID_USE_CASES = [
  "macos_automation",
  "ios_xcode",
  "local_ollama",
  "multi_channel_openclaw",
  "other",
] as const;

const VALID_REGIONS = ["us", "eu", "asia", "any"] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_WINDOW_SECONDS = 3600;
const MAX_NOTE_LENGTH = 300;
const MAX_BODY_BYTES = 4096;

type WaitlistUseCase = (typeof VALID_USE_CASES)[number];
type WaitlistRegion = (typeof VALID_REGIONS)[number];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseEmailList(raw: string | undefined): string[] {
  return Array.from(
    new Set(
      (raw ?? "")
        .split(/[,\n]/)
        .map((v) => v.trim())
        .filter((v) => EMAIL_RE.test(v)),
    ),
  );
}

function resolveClientIp(headers: Headers): string {
  if (process.env.VERCEL === "1") {
    const forwarded = headers.get("x-forwarded-for") ?? "";
    const first = forwarded.split(",")[0]?.trim() ?? "";
    const normalized = normalizeSupportIp(first);
    if (normalized) return normalized;
  }

  const trustedHeader = process.env.SUPPORT_CHAT_TRUSTED_IP_HEADER?.trim();
  if (trustedHeader) {
    const raw = headers.get(trustedHeader) ?? "";
    const first = raw.split(",")[0]?.trim() ?? "";
    const normalized = normalizeSupportIp(first);
    if (normalized) return normalized;
  }

  if (process.env.NODE_ENV !== "production") {
    return "127.0.0.1";
  }

  throw new Error("Trusted client IP missing or invalid");
}

type JsonBodyReadResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: 400 | 413; error: string };

async function readJsonBodyWithLimit(
  request: NextRequest,
  maxBytes: number,
): Promise<JsonBodyReadResult> {
  const rawLength = request.headers.get("content-length");
  if (rawLength !== null) {
    const contentLength = Number(rawLength);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: "Invalid JSON body" };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, status: 413, error: "Payload too large" };
        }
        chunks.push(value);
      }
    }
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON body" };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(merged);
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "Invalid request body" };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON body" };
  }
}

async function checkWaitlistRateLimit(
  headers: Headers,
): Promise<{ allowed: boolean; retryAfter: number }> {
  if (!process.env.DATABASE_URL) {
    return { allowed: true, retryAfter: 0 };
  }

  const ip = resolveClientIp(headers);
  const key = createHash("sha256")
    .update(`mac_waitlist:ip:${ip}`)
    .digest("hex");

  const { db } = await import("@/lib/db");
  const result = await db.execute<{
    allowed: boolean;
    retry_after: number;
  }>(sql`
    WITH cleanup AS (
      DELETE FROM support_rate_limit WHERE key IN (
        SELECT key FROM support_rate_limit
        WHERE expires_at < now() - interval '1 day' AND key <> ${key}
        ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
      )
    )
    INSERT INTO support_rate_limit (key, count, expires_at)
    VALUES (${key}, 1, now() + ${RATE_LIMIT_WINDOW_SECONDS} * interval '1 second')
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN support_rate_limit.expires_at <= now() THEN 1
        ELSE LEAST(support_rate_limit.count + 1, ${RATE_LIMIT_MAX_REQUESTS + 1}) END,
      expires_at = CASE WHEN support_rate_limit.expires_at <= now()
        THEN now() + ${RATE_LIMIT_WINDOW_SECONDS} * interval '1 second'
        ELSE support_rate_limit.expires_at END
    RETURNING count <= ${RATE_LIMIT_MAX_REQUESTS} AS allowed,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (expires_at - now()))))::integer AS retry_after
  `);

  const row = result.rows[0];
  if (!row) return { allowed: true, retryAfter: 0 };
  return { allowed: row.allowed, retryAfter: row.retry_after };
}

async function resolveRecipients(): Promise<string[]> {
  for (const raw of [
    process.env.MAC_MINI_WAITLIST_NOTIFY_EMAIL,
    process.env.OPENCLAW_RELEASE_NOTIFY_EMAIL,
    process.env.ADMIN_EMAILS,
  ]) {
    const list = parseEmailList(raw);
    if (list.length > 0) return list;
  }

  if (process.env.DATABASE_URL) {
    try {
      const { db } = await import("@/lib/db");
      const { user } = await import("@/lib/db/schema");
      const adminRows = await db
        .select({ email: user.email })
        .from(user)
        .where(eq(user.role, "admin"));
      const admins = Array.from(
        new Set(
          adminRows
            .map((row) => row.email?.trim() ?? "")
            .filter((v) => EMAIL_RE.test(v)),
        ),
      );
      if (admins.length > 0) return admins;
    } catch (error) {
      console.warn(
        "mac-mini-waitlist: admin lookup failed, falling back:",
        error,
      );
    }
  }

  return [siteConfig.contact.email];
}

export async function POST(request: NextRequest) {
  const bodyResult = await readJsonBodyWithLimit(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status },
    );
  }
  const body = bodyResult.data;

  // Honeypot: silently accept bot submissions without triggering email.
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address" },
      { status: 400 },
    );
  }

  const useCase = typeof body.useCase === "string" ? body.useCase.trim() : "";
  if (!VALID_USE_CASES.includes(useCase as WaitlistUseCase)) {
    return NextResponse.json({ error: "Invalid use case" }, { status: 400 });
  }

  const region = typeof body.region === "string" ? body.region.trim() : "";
  if (!VALID_REGIONS.includes(region as WaitlistRegion)) {
    return NextResponse.json({ error: "Invalid region" }, { status: 400 });
  }

  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (note.length > MAX_NOTE_LENGTH) {
    return NextResponse.json(
      { error: `Note must be ${MAX_NOTE_LENGTH} characters or fewer` },
      { status: 400 },
    );
  }

  const rawLocale = typeof body.locale === "string" ? body.locale.trim() : "en";
  const locale = (locales as readonly string[]).includes(rawLocale)
    ? rawLocale
    : "en";

  try {
    const limit = await checkWaitlistRateLimit(request.headers);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfter || 60) },
        },
      );
    }
  } catch (error) {
    console.warn("mac-mini-waitlist: rate limit check failed:", error);
    return NextResponse.json(
      { error: "Service unavailable. Please try again shortly." },
      { status: 503 },
    );
  }

  const recipients = await resolveRecipients();
  const submittedAt = new Date().toISOString();
  const subject = `[ClawSimple Mac mini Pilot] ${useCase} (${region}) - ${email}`;
  const text = [
    "New Cloud Mac mini Pilot waitlist submission",
    `Submitted At: ${submittedAt}`,
    `Email: ${email}`,
    `Use Case: ${useCase}`,
    `Preferred Region: ${region}`,
    `Locale: ${locale}`,
    `Note: ${note || "(none)"}`,
  ].join("\n");

  const html = [
    `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#171512;">`,
    `<h2>New Cloud Mac mini Pilot waitlist submission</h2>`,
    `<p><strong>Submitted At:</strong> ${escapeHtml(submittedAt)}<br/>`,
    `<strong>Email:</strong> ${escapeHtml(email)}<br/>`,
    `<strong>Use Case:</strong> ${escapeHtml(useCase)}<br/>`,
    `<strong>Preferred Region:</strong> ${escapeHtml(region)}<br/>`,
    `<strong>Locale:</strong> ${escapeHtml(locale)}</p>`,
    `<p><strong>Note:</strong><br/>${escapeHtml(note || "(none)")}</p>`,
    `</div>`,
  ].join("");

  try {
    for (const to of recipients) {
      await sendEmail({ to, subject, html, text });
    }
  } catch (error) {
    console.error(
      "mac-mini-waitlist: failed to send notification email:",
      error,
    );
    return NextResponse.json(
      {
        error: "Unable to record request right now. Please try again shortly.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true });
}
