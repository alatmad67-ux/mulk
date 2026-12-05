import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Building2 } from "lucide-react";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { getServerSessionUser } from "@/lib/auth/server";
import {
  fetchApprovedPropertyById,
  fetchPropertyByIdForAuthorizedViewer,
} from "@/lib/data/public-queries";
import { formatPriceIqd, getEffectivePropertyCode } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyDetailView } from "@/components/properties/property-detail-view";

export async function generateMetadata({
  params,
}: PageProps<"/properties/[id]">): Promise<Metadata> {
  const { id } = await params;
  const result = await fetchApprovedPropertyById(id);
  const { property, images } = result.data;

  // Never leak metadata of unapproved/draft/rejected listings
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
  const description = `${typeLabel} ${purposeLabel} في ${property.district} - كربلاء المقدسة | السعر: ${priceText}.`;
  const imageUrl =
    images[0]?.secureUrl || property.coverImageUrl || "/brand/mulk-logo.jpg";

  return {
    title: property.title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: `${property.title} — ${priceText}`,
      description,
      url: `https://mulk-kb.vercel.app/properties/${encodeURIComponent(property.id)}`,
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

async function PropertyDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const { id } = await paramsPromise;
  const result = await fetchApprovedPropertyById(id);

  if (!result.configured) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="تفاصيل العقار غير متوفرة مؤقتاً"
        description="تعذر تحميل بيانات العقار حالياً، يرجى المحاولة بعد قليل."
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

  let { property, images, officeSlug } = result.data;
  if (!property && !result.error) {
    const sessionUser = await getServerSessionUser();
    if (sessionUser) {
      const managerView = await fetchPropertyByIdForAuthorizedViewer(id, {
        uid: sessionUser.uid,
        role: sessionUser.profile.role,
        officeId: sessionUser.profile.officeId,
      });
      property = managerView.property;
      images = managerView.images;
      officeSlug = null;
    }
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

  if (!property) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="العقار غير موجود أو غير متاح للعرض"
        description="قد يكون هذا الإعلان قيد المراجعة أو تمت أرشفته أو حذفه."
        action={
          <Link href="/properties">
            <Button variant="primary" size="sm">
              تصفح العقارات المتاحة
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <PropertyDetailView
      property={property}
      images={images}
      officeSlug={officeSlug}
    />
  );
}

export default function PropertyDetailPage(props: PageProps<"/properties/[id]">) {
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
        <PropertyDetailContent paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
