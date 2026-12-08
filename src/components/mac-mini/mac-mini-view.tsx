"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Server,
  Cpu,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FaqJsonLd } from "@/components/seo/faq-json-ld";
import { trackUmami } from "@/lib/analytics/umami";
import type { PublicMacMiniProvider } from "@/data/mac-mini-providers";

interface MacMiniViewProps {
  locale: string;
  providers: PublicMacMiniProvider[];
}

type FilterMode = "all" | "shortTerm" | "monthly";

const USE_CASES = [
  "macos_automation",
  "ios_xcode",
  "local_ollama",
  "multi_channel_openclaw",
  "other",
] as const;

const REGIONS = ["us", "eu", "asia", "any"] as const;

export function MacMiniView({ locale, providers }: MacMiniViewProps) {
  const t = useTranslations("macMini");

  const [filter, setFilter] = useState<FilterMode>("all");
  const [email, setEmail] = useState("");
  const [useCase, setUseCase] =
    useState<(typeof USE_CASES)[number]>("macos_automation");
  const [region, setRegion] = useState<(typeof REGIONS)[number]>("us");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredProviders = providers.filter((provider) => {
    if (filter === "all") return true;
    if (filter === "shortTerm") {
      return (
        provider.billingType === "daily_monthly" ||
        provider.billingType === "hourly_monthly"
      );
    }
    return provider.billingType === "monthly";
  });

  const faqs = [0, 1, 2, 3, 4].map((index) => ({
    question: t(`faq.items.${index}.question`),
    answer: t(`faq.items.${index}.answer`),
  }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/mac-mini-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          useCase,
          region,
          note,
          locale,
          website,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setErrorMsg(data.error || t("pilot.errorGeneric"));
        return;
      }

      setSubmitted(true);
      trackUmami("Mac Mini Waitlist Submitted", {
        locale,
        use_case: useCase,
        region,
      });
    } catch {
      setErrorMsg(t("pilot.errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-[#f9f6f1] text-[#171512] dark:bg-zinc-950 dark:text-zinc-100">
      <FaqJsonLd faqs={faqs} />

      {/* Hero */}
      <section className="border-b border-[#e7ddd2] py-16 md:py-24 dark:border-zinc-800">
        <div className="mx-auto max-w-5xl px-6 md:px-10">
          <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#b94e29] dark:text-orange-400">
            {t("hero.eyebrow")}
          </p>
          <h1 className="mt-4 max-w-4xl font-[var(--font-display)] text-4xl leading-[1.06] tracking-[-0.4px] text-[#171512] sm:text-5xl md:text-6xl dark:text-zinc-50">
            {t("hero.title")}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#5c534c] sm:text-lg dark:text-zinc-300">
            {t("hero.subtitle")}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button
              asChild
              className="rounded-full bg-[#171512] px-6 text-[#f9f6f1] hover:bg-[#2d2823] dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <a href="#providers">
                {t("hero.primaryCta")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </a>
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-[#d6c9ba] bg-transparent px-6 text-[#171512] hover:bg-[#efe8df] dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-900"
            >
              <Link href={`/${locale}#deploy`}>{t("hero.secondaryCta")}</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Reality check */}
      <section className="border-b border-[#e7ddd2] py-14 dark:border-zinc-800">
        <div className="mx-auto max-w-5xl px-6 md:px-10">
          <h2 className="font-[var(--font-display)] text-2xl tracking-[-0.3px] text-[#171512] sm:text-3xl dark:text-zinc-50">
            {t("reality.title")}
          </h2>
          <div className="mt-7 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-[#e7ddd2] bg-white/80 p-6 dark:border-zinc-800 dark:bg-zinc-900/60">
              <Cpu className="h-5 w-5 text-[#b94e29] dark:text-orange-400" />
              <h3 className="mt-3 text-base font-semibold text-[#171512] dark:text-zinc-50">
                {t("reality.cards.whenMac.title")}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#5c534c] dark:text-zinc-300">
                {t("reality.cards.whenMac.body")}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e7ddd2] bg-white/80 p-6 dark:border-zinc-800 dark:bg-zinc-900/60">
              <Server className="h-5 w-5 text-[#b94e29] dark:text-orange-400" />
              <h3 className="mt-3 text-base font-semibold text-[#171512] dark:text-zinc-50">
                {t("reality.cards.whenLinux.title")}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#5c534c] dark:text-zinc-300">
                {t("reality.cards.whenLinux.body")}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e7ddd2] bg-white/80 p-6 dark:border-zinc-800 dark:bg-zinc-900/60">
              <AlertTriangle className="h-5 w-5 text-[#b94e29] dark:text-orange-400" />
              <h3 className="mt-3 text-base font-semibold text-[#171512] dark:text-zinc-50">
                {t("reality.cards.imessageCaveat.title")}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#5c534c] dark:text-zinc-300">
                {t("reality.cards.imessageCaveat.body")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section
        id="providers"
        className="border-b border-[#e7ddd2] py-16 dark:border-zinc-800"
      >
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-[var(--font-display)] text-3xl tracking-[-0.3px] text-[#171512] sm:text-4xl dark:text-zinc-50">
                {t("table.title")}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5c534c] dark:text-zinc-400">
                {t("table.subtitle")}
              </p>
            </div>

            <div className="inline-flex rounded-full border border-[#e2d7ca] bg-[#f2ece3] p-1 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900">
              {(["all", "shortTerm", "monthly"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilter(mode)}
                  className={`rounded-full px-3.5 py-1.5 transition-colors ${
                    filter === mode
                      ? "bg-[#171512] text-[#f9f6f1] dark:bg-zinc-100 dark:text-zinc-950"
                      : "text-[#5c534c] hover:text-[#171512] dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                >
                  {t(`table.filters.${mode}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 overflow-x-auto rounded-2xl border border-[#e7ddd2] bg-white dark:border-zinc-800 dark:bg-zinc-900/70">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e7ddd2] bg-[#f6f2ec] text-xs font-semibold uppercase tracking-wider text-[#5c534c] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  <th className="px-5 py-3.5">{t("table.columns.provider")}</th>
                  <th className="px-5 py-3.5">{t("table.columns.hardware")}</th>
                  <th className="px-5 py-3.5">{t("table.columns.price")}</th>
                  <th className="px-5 py-3.5">
                    {t("table.columns.billingRegion")}
                  </th>
                  <th className="px-5 py-3.5">{t("table.columns.notes")}</th>
                  <th className="px-5 py-3.5 text-right">
                    {t("table.columns.action")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eee6dc] dark:divide-zinc-800">
                {/* Managed Linux Baseline Row */}
                <tr className="bg-[#fdf6ef] dark:bg-orange-950/20">
                  <td className="px-5 py-4 align-top">
                    <div className="font-semibold text-[#171512] dark:text-zinc-50">
                      {t("table.clawsimpleRow.name")}
                    </div>
                    <span className="mt-1 inline-block rounded-full bg-[#b94e29]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#b94e29] dark:bg-orange-500/15 dark:text-orange-300">
                      {t("table.clawsimpleRow.badge")}
                    </span>
                  </td>
                  <td className="px-5 py-4 align-top text-[#473f39] dark:text-zinc-300">
                    {t("table.clawsimpleRow.hardware")}
                  </td>
                  <td className="px-5 py-4 align-top font-medium tabular-nums text-[#171512] dark:text-zinc-50">
                    {t("table.clawsimpleRow.price")}
                  </td>
                  <td className="px-5 py-4 align-top text-[#5c534c] dark:text-zinc-400">
                    {t("table.clawsimpleRow.billingRegion")}
                  </td>
                  <td className="px-5 py-4 align-top text-[#5c534c] dark:text-zinc-300">
                    {t("table.clawsimpleRow.notes")}
                  </td>
                  <td className="px-5 py-4 text-right align-top">
                    <Button
                      asChild
                      size="sm"
                      className="rounded-full bg-[#b94e29] px-4 text-white hover:bg-[#9f4121]"
                    >
                      <Link href={`/${locale}#deploy`}>
                        {t("table.clawsimpleRow.action")}
                      </Link>
                    </Button>
                  </td>
                </tr>

                {filteredProviders.map((provider) => (
                  <tr
                    key={provider.slug}
                    className="transition-colors hover:bg-[#faf7f2] dark:hover:bg-zinc-900"
                  >
                    <td className="px-5 py-4 align-top">
                      <div className="font-semibold text-[#171512] dark:text-zinc-100">
                        {provider.name}
                      </div>
                      {provider.isAffiliate && (
                        <span className="mt-1 inline-block text-[11px] text-[#7a6f67] dark:text-zinc-400">
                          {t("table.affiliateTag")}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 align-top text-[#473f39] dark:text-zinc-300">
                      {provider.hardware}
                    </td>
                    <td className="px-5 py-4 align-top font-medium tabular-nums text-[#171512] dark:text-zinc-100">
                      {provider.priceSummary}
                    </td>
                    <td className="px-5 py-4 align-top text-[#5c534c] dark:text-zinc-400">
                      <div>
                        {t(`table.billingLabels.${provider.billingType}`)}
                      </div>
                      <div className="text-xs opacity-80">
                        {provider.region}
                      </div>
                    </td>
                    <td className="px-5 py-4 align-top text-[#5c534c] dark:text-zinc-300">
                      {t(`table.providerNotes.${provider.slug}`)}
                    </td>
                    <td className="px-5 py-4 text-right align-top">
                      <a
                        href={`/go/mac/${provider.slug}`}
                        target="_blank"
                        rel={
                          provider.isAffiliate
                            ? "noopener noreferrer sponsored"
                            : "noopener noreferrer nofollow"
                        }
                        onClick={() =>
                          trackUmami("Mac Provider Clicked", {
                            provider: provider.slug,
                            locale,
                            has_affiliate: provider.isAffiliate,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#d6c9ba] px-3.5 py-1.5 text-xs font-medium text-[#171512] transition-colors hover:bg-[#f2ece3] dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800"
                      >
                        {t("table.visitAction")}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 text-xs text-[#6f655d] dark:text-zinc-400">
            {t("table.disclosure")}
          </p>
        </div>
      </section>

      {/* 5-Seat Managed Pilot Waitlist */}
      <section
        id="pilot"
        className="border-b border-[#e7ddd2] py-16 dark:border-zinc-800"
      >
        <div className="mx-auto max-w-3xl px-6 md:px-10">
          <div className="rounded-2xl border border-[#e7ddd2] bg-white p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#b94e29] dark:text-orange-400">
                {t("pilot.eyebrow")}
              </p>
              <div className="flex items-center gap-2 text-xs tabular-nums text-[#5c534c] dark:text-zinc-400">
                <span className="rounded-full border border-[#e7ddd2] px-2.5 py-0.5 dark:border-zinc-700">
                  {t("pilot.targetPriceLabel")}
                </span>
                <span className="rounded-full border border-[#e7ddd2] px-2.5 py-0.5 dark:border-zinc-700">
                  {t("pilot.dueTodayLabel")}
                </span>
              </div>
            </div>

            <h2 className="mt-3 font-[var(--font-display)] text-2xl tracking-[-0.3px] text-[#171512] sm:text-3xl dark:text-zinc-50">
              {t("pilot.title")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#5c534c] dark:text-zinc-300">
              {t("pilot.subtitle")}
            </p>

            {submitted ? (
              <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <span>{t("pilot.successTitle")}</span>
                </div>
                <p className="mt-2 text-sm opacity-90">
                  {t("pilot.successBody")}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {/* Honeypot field */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="mac-pilot-website">Website</label>
                  <input
                    id="mac-pilot-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="mac-pilot-email">
                    {t("pilot.emailLabel")}
                  </Label>
                  <Input
                    id="mac-pilot-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("pilot.emailPlaceholder")}
                    className="mt-1.5"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="mac-pilot-usecase">
                      {t("pilot.useCaseLabel")}
                    </Label>
                    <select
                      id="mac-pilot-usecase"
                      value={useCase}
                      onChange={(e) =>
                        setUseCase(e.target.value as (typeof USE_CASES)[number])
                      }
                      className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                    >
                      {USE_CASES.map((item) => (
                        <option key={item} value={item}>
                          {t(`pilot.useCases.${item}`)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="mac-pilot-region">
                      {t("pilot.regionLabel")}
                    </Label>
                    <select
                      id="mac-pilot-region"
                      value={region}
                      onChange={(e) =>
                        setRegion(e.target.value as (typeof REGIONS)[number])
                      }
                      className="mt-1.5 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                    >
                      {REGIONS.map((item) => (
                        <option key={item} value={item}>
                          {t(`pilot.regions.${item}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="mac-pilot-note">{t("pilot.noteLabel")}</Label>
                  <Textarea
                    id="mac-pilot-note"
                    rows={3}
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t("pilot.notePlaceholder")}
                    className="mt-1.5"
                  />
                </div>

                {errorMsg && (
                  <p
                    className="text-sm text-red-600 dark:text-red-400"
                    role="alert"
                  >
                    {errorMsg}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-[#171512] px-6 text-[#f9f6f1] hover:bg-[#2d2823] dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  {submitting ? t("pilot.submittingCta") : t("pilot.submitCta")}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-6 md:px-10">
          <div className="text-center">
            <p className="text-xs uppercase tracking-[0.28em] text-[#b94e29] dark:text-orange-400">
              {t("faq.eyebrow")}
            </p>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl text-[#171512] sm:text-4xl dark:text-zinc-50">
              {t("faq.title")}
            </h2>
          </div>

          <div className="mt-10 space-y-4">
            {faqs.map((item) => (
              <details
                key={item.question}
                className="group rounded-2xl border border-[#e7ddd2] bg-white/80 p-5 transition-colors hover:border-[#c98b6d] dark:border-zinc-800 dark:bg-zinc-900/60"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[#171512] dark:text-zinc-100">
                  <span>{item.question}</span>
                  <span className="text-sm text-[#b94e29] transition-transform group-open:rotate-45 dark:text-orange-400">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-6 text-[#5c534c] dark:text-zinc-300">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
