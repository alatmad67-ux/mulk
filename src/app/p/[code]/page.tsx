import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2 } from "lucide-react";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { fetchApprovedPropertyByCodeOrId } from "@/lib/data/public-queries";
import { formatPriceIqd, getEffectivePropertyCode } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyDetailView } from "@/components/properties/property-detail-view";

export async function generateMetadata({
  params,
}: PageProps<"/p/[code]">): Promise<Metadata> {
  const { code } = await params;
  const result = await fetchApprovedPropertyByCodeOrId(code);
  const { property, images } = result.data;

  if (!property) {
    return {
      title: "تفاصيل العقار | مُلك",
      robots: { index: false, follow: false },
    };
  }

  const stableCode = getEffectivePropertyCode(property);
  const canonicalPath = `/p/${encodeURIComponent(stableCode)}`;
  const priceText = formatPriceIqd(property.priceIqd);
  const purposeLabel = PROPERTY_PURPOSE_LABELS[property.purpose];
  const typeLabel = PROPERTY_TYPE_LABELS[property.propertyType];
  const description = `${typeLabel} ${purposeLabel} في ${property.district} - كربلاء المقدسة | السعر: ${priceText}. ${property.description.slice(0, 110)}`;
  const imageUrl =
    images[0]?.secureUrl || property.coverImageUrl || "/brand/mulk-logo.jpg";

  return {
    title: `${property.title} (${stableCode})`,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: `${property.title} — ${priceText}`,
      description,
      url: `https://mulk-kb.vercel.app${canonicalPath}`,
      type: "article",
      locale: "ar_IQ",
      images: [{ url: imageUrl, alt: property.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${property.title} — ${priceText}`,
      description,
      images: [imageUrl],
    },
  };
}

async function StandalonePropertyContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ code: string }>;
}) {
  const { code } = await paramsPromise;
  const result = await fetchApprovedPropertyByCodeOrId(code);

  if (!result.configured) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="العقار غير متاح مؤقتاً"
        description="يرجى المحاولة بعد قليل."
        action={
          <Link href="/properties">
            <Button variant="secondary" size="sm">
              العودة إلى العقارات
            </Button>
          </Link>
        }
      />
    );
  }

  if (result.error) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="تعذر تحميل تفاصيل العقار"
        description={result.error}
        action={
          <Link href="/properties">
            <Button variant="secondary" size="sm">
              العودة إلى العقارات
            </Button>
          </Link>
        }
      />
    );
  }

  const { property, images, officeSlug } = result.data;
  if (!property) {
    notFound();
  }

  return (
    <PropertyDetailView
      property={property}
      images={images}
      officeSlug={officeSlug}
    />
  );
}

export default function StandalonePropertyPage(props: PageProps<"/p/[code]">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8 pb-24 md:pb-14">
      <Suspense
        fallback={
          <div className="space-y-5">
            <div className="h-8 w-44 animate-pulse rounded-xl bg-surface-muted" />
            <div className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
          </div>
        }
      >
        <StandalonePropertyContent paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
