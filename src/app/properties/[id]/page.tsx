import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bath,
  BedDouble,
  Building2,
  MapPin,
  Maximize2,
  ShieldCheck,
} from "lucide-react";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { getServerSessionUser } from "@/lib/auth/server";
import {
  fetchApprovedPropertyById,
  fetchPropertyByIdForAuthorizedViewer,
} from "@/lib/data/public-queries";
import { formatAreaSqm, formatPriceIqd } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AvailabilityPill } from "@/components/ui/status-pill";
import { PropertyDetailActions } from "@/components/properties/property-detail-actions";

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
        title="خدمة تفاصيل العقار بانتظار تهيئة قاعدة البيانات"
        description="أكمل إعداد Firebase Admin في ملف البيئة لعرض بيانات العقار الحية وصوره من Firestore وCloudinary."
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

  let { property, images } = result.data;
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

  const gallery =
    images.length > 0
      ? images.map((img) => img.secureUrl)
      : property.coverImageUrl
        ? [property.coverImageUrl]
        : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/properties"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى قائمة العقارات</span>
        </Link>

        <div className="flex items-center gap-2">
          <Badge tone={property.purpose === "sale" ? "navy" : "gold"}>
            {PROPERTY_PURPOSE_LABELS[property.purpose]}
          </Badge>
          <AvailabilityPill status={property.availabilityStatus} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card className="overflow-hidden p-0">
            <div className="relative aspect-[16/10] w-full bg-surface-muted">
              {gallery[0] ? (
                <Image
                  src={gallery[0]}
                  alt={property.title}
                  fill
                  priority
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-navy text-gold">
                  <Building2 className="h-12 w-12" />
                  <span className="text-sm text-white/80">
                    لم تُرفع صور لهذا العقار بعد
                  </span>
                </div>
              )}
            </div>
            {gallery.length > 1 ? (
              <div className="grid grid-cols-4 gap-2 p-3">
                {gallery.slice(1, 5).map((url, idx) => (
                  <div
                    key={url}
                    className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-muted"
                  >
                    <Image
                      src={url}
                      alt={`${property.title} - صورة ${idx + 2}`}
                      fill
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </Card>

          <Card className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-gold" />
                  {property.district}
                </span>
                <span>·</span>
                <span>{PROPERTY_TYPE_LABELS[property.propertyType]}</span>
                {property.deedType ? (
                  <>
                    <span>·</span>
                    <span>{property.deedType}</span>
                  </>
                ) : null}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-ink">
                {property.title}
              </h1>
              <p className="text-2xl font-bold text-navy dark:text-gold tabular-nums">
                {formatPriceIqd(property.priceIqd)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-2">
              <div className="rounded-2xl bg-surface-muted/70 p-3 text-center">
                <Maximize2 className="mx-auto h-4 w-4 text-gold" />
                <p className="mt-1 text-xs text-ink-muted">المساحة</p>
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {formatAreaSqm(property.areaSqm)}
                </p>
              </div>
              <div className="rounded-2xl bg-surface-muted/70 p-3 text-center">
                <BedDouble className="mx-auto h-4 w-4 text-gold" />
                <p className="mt-1 text-xs text-ink-muted">غرف النوم</p>
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {property.bedrooms ?? "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-surface-muted/70 p-3 text-center">
                <Bath className="mx-auto h-4 w-4 text-gold" />
                <p className="mt-1 text-xs text-ink-muted">الحمامات</p>
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {property.bathrooms ?? "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-surface-muted/70 p-3 text-center">
                <Building2 className="mx-auto h-4 w-4 text-gold" />
                <p className="mt-1 text-xs text-ink-muted">الطوابق</p>
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {property.floors ?? "—"}
                </p>
              </div>
            </div>

            <div className="space-y-2 border-t border-line pt-4">
              <h2 className="text-base font-semibold text-ink">وصف العقار</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                {property.description}
              </p>
            </div>

            {property.features?.length ? (
              <div className="space-y-2 border-t border-line pt-4">
                <h2 className="text-base font-semibold text-ink">المواصفات والمزايا</h2>
                <div className="flex flex-wrap gap-2">
                  {property.features.map((feat) => (
                    <Badge key={feat} tone="neutral">
                      {feat}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-gold">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-ink-muted">جهة المتابعة والتواصل</p>
                <h3 className="text-base font-bold text-ink">
                  {property.managedByAdmin
                    ? "تحت إشراف إدارة مُلك"
                    : property.officeName || "مكتب عقاري معتمد"}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  {property.managedByAdmin
                    ? "إعلانات الملاك الأفراد تُدار معايناتها والتواصل بشأنها عبر فريق مُلك لضمان الموثوقية."
                    : "إعلان منشور من مكتب عقاري معتمد في كربلاء المقدسة."}
                </p>
              </div>
            </div>

            <PropertyDetailActions
              propertyId={property.id}
              propertyTitle={property.title}
            />
          </Card>

          <Card className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">الموقع على الخريطة</h3>
            <p className="text-xs text-ink-secondary">
              {property.addressDetails || `${property.district} — كربلاء المقدسة`}
            </p>
            <div className="rounded-2xl border border-line bg-surface-muted/60 p-4 text-center text-xs text-ink-muted space-y-2">
              {property.location?.lat && property.location?.lng ? (
                <>
                  <p>
                    الإحداثيات: {property.location.lat.toFixed(5)},{" "}
                    {property.location.lng.toFixed(5)}
                  </p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${property.location.lat},${property.location.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block font-semibold text-gold hover:underline"
                  >
                    فتح الموقع في خرائط Google
                  </a>
                </>
              ) : (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${property.district} كربلاء العراق`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-semibold text-gold hover:underline"
                >
                  عرض المنطقة في خرائط Google
                </a>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function PropertyDetailPage(props: PageProps<"/properties/[id]">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 pb-24 md:pb-14">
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
