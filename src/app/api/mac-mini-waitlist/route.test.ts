// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  sendEmail: vi.fn(),
  dbExecute: vi.fn(),
}));

vi.mock("@/lib/email/mailer", () => ({
  sendEmail: mocks.sendEmail,
}));

vi.mock("@/lib/db", () => ({
  db: {
    execute: mocks.dbExecute,
    select: vi.fn(),
  },
}));

function makeRequest(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost:3000/api/mac-mini-waitlist", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("MAC_MINI_WAITLIST_NOTIFY_EMAIL", "ops@clawsimple.com");
  mocks.sendEmail.mockReset().mockResolvedValue({ ok: true });
  mocks.dbExecute
    .mockReset()
    .mockResolvedValue({ rows: [{ allowed: true, retry_after: 60 }] });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/mac-mini-waitlist", () => {
  it("rejects invalid email, useCase, region, and oversized notes", async () => {
    expect(
      (
        await POST(
          makeRequest({
            email: "bad-email",
            useCase: "macos_automation",
            region: "us",
          }),
        )
      ).status,
    ).toBe(400);

    expect(
      (
        await POST(
          makeRequest({
            email: "a@b.com",
            useCase: "invalid_case",
            region: "us",
          }),
        )
      ).status,
    ).toBe(400);

    expect(
      (
        await POST(
          makeRequest({
            email: "a@b.com",
            useCase: "macos_automation",
            region: "mars",
          }),
        )
      ).status,
    ).toBe(400);

    expect(
      (
        await POST(
          makeRequest({
            email: "a@b.com",
            useCase: "macos_automation",
            region: "us",
            note: "x".repeat(301),
          }),
        )
      ).status,
    ).toBe(400);
  });

  it("silently accepts honeypot submissions without sending email", async () => {
    const res = await POST(
      makeRequest({
        email: "bot@example.com",
        useCase: "macos_automation",
        region: "us",
        website: "https://spam.example",
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("returns 429 when rate limited", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test");
    vi.stubEnv("VERCEL", "1");
    mocks.dbExecute.mockResolvedValueOnce({
      rows: [{ allowed: false, retry_after: 120 }],
    });

    const res = await POST(
      makeRequest(
        {
          email: "user@example.com",
          useCase: "ios_xcode",
          region: "eu",
        },
        { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
      ),
    );

    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("120");
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("sends HTML-escaped email notification for valid submission", async () => {
    const res = await POST(
      makeRequest({
        email: "Founder@Example.com",
        useCase: "local_ollama",
        region: "asia",
        locale: "zh-Hans",
        note: "Need <script>alert(1)</script> 24GB RAM",
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mocks.sendEmail).toHaveBeenCalledTimes(1);

    const emailPayload = mocks.sendEmail.mock.calls[0][0];
    expect(emailPayload.to).toBe("ops@clawsimple.com");
    expect(emailPayload.subject).toContain(
      "local_ollama (asia) - founder@example.com",
    );
    expect(emailPayload.html).toContain(
      "&lt;script&gt;alert(1)&lt;/script&gt;",
    );
    expect(emailPayload.html).not.toContain("<script>");
  });

  it("rejects oversized JSON body without Content-Length header with 413", async () => {
    const res = await POST(
      makeRequest({
        email: "user@example.com",
        useCase: "macos_automation",
        region: "us",
        note: "a".repeat(5000),
      }),
    );

    expect(res.status).toBe(413);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("fails closed with 503 in production when no trusted IP header is present", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("SUPPORT_CHAT_TRUSTED_IP_HEADER", "");

    const res = await POST(
      makeRequest(
        {
          email: "user@example.com",
          useCase: "macos_automation",
          region: "us",
        },
        { "x-real-ip": "203.0.113.55" },
      ),
    );

    expect(res.status).toBe(503);
    expect(mocks.dbExecute).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});
