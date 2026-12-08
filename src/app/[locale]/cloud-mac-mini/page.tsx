import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageViewTracker } from "@/components/analytics/page-view-tracker";
import { MacMiniView } from "@/components/mac-mini/mac-mini-view";
import { getPublicMacProviders } from "@/data/mac-mini-providers";
import { constructMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "macMini.meta" });

  return constructMetadata({
    title: t("title"),
    description: t("description"),
    locale,
    path: "/cloud-mac-mini",
  });
}

export default async function CloudMacMiniPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const providers = getPublicMacProviders();

  return (
    <>
      <PageViewTracker locale={locale} />
      <MacMiniView locale={locale} providers={providers} />
    </>
  );
}
