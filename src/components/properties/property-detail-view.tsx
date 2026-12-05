import Link from "next/link";
import {
  ArrowRight,
  Bath,
  BedDouble,
  Building2,
  Calendar,
  ExternalLink,
  Eye,
  Hash,
  Layers,
  MapPin,
  Maximize2,
  ShieldCheck,
  Tag,
} from "lucide-react";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import {
  formatArabicDate,
  formatAreaSqm,
  formatPriceIqd,
  getEffectivePropertyCode,
} from "@/lib/utils";
import type { PropertyImageRecord, PropertyListing } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { AvailabilityPill } from "@/components/ui/status-pill";
import { PropertyDetailActions } from "@/components/properties/property-detail-actions";
import { PropertyGallery } from "@/components/properties/property-gallery";
import { PropertyShareTools } from "@/components/properties/property-share-tools";

interface PropertyDetailViewProps {
  property: PropertyListing;
  images: PropertyImageRecord[];
  officeSlug?: string | null;
}

export function PropertyDetailView({
  property,
  images,
  officeSlug = null,
}: PropertyDetailViewProps) {
  const gallery =
    images.length > 0
      ? images.map((img) => img.secureUrl)
      : property.coverImageUrl
        ? [property.coverImageUrl]
        : [];
  const propertyCode = getEffectivePropertyCode(property);
  const publishedDate = formatArabicDate(
    property.publishedAt ?? property.createdAt
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/properties"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink print:hidden"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى قائمة العقارات</span>
        </Link>

        <PropertyShareTools
          propertyId={property.id}
          propertyCode={propertyCode}
          propertyTitle={property.title}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5">
          <PropertyGallery title={property.title} images={gallery} />

          {/* Metrics Strip (Views, Publish Date, Property Code) */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-line bg-surface px-3 py-2.5 text-center">
              <p className="inline-flex items-center justify-center gap-1 text-[11px] text-ink-muted">
                <Eye className="h-3.5 w-3.5 text-gold" />
                <span>المشاهدات</span>
              </p>
              <p className="mt-0.5 text-sm font-bold text-ink tabular-nums">
                {property.viewsCount ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-surface px-3 py-2.5 text-center">
              <p className="inline-flex items-center justify-center gap-1 text-[11px] text-ink-muted">
                <Calendar className="h-3.5 w-3.5 text-gold" />
                <span>تاريخ النشر</span>
              </p>
              <p className="mt-0.5 text-xs sm:text-sm font-bold text-ink">
                {publishedDate}
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-surface px-3 py-2.5 text-center">
              <p className="inline-flex items-center justify-center gap-1 text-[11px] text-ink-muted">
                <Hash className="h-3.5 w-3.5 text-gold" />
                <span>رقم العقار</span>
              </p>
              <p
                className="mt-0.5 text-xs sm:text-sm font-bold text-gold tabular-nums"
                dir="ltr"
              >
                {propertyCode}
              </p>
            </div>
          </div>

          {/* Primary Price & Identity Card */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <h1 className="text-2xl sm:text-3xl font-bold text-ink">
                  {property.title}
                </h1>
                <p className="inline-flex items-center gap-1.5 text-sm text-ink-secondary">
                  <MapPin className="h-4 w-4 text-gold" />
                  <span>
                    كربلاء المقدسة — {property.district}
                    {property.addressDetails ? ` (${property.addressDetails})` : ""}
                  </span>
                </p>
              </div>
              <AvailabilityPill status={property.availabilityStatus} />
            </div>

            <div className="rounded-2xl border border-gold/25 bg-gold-soft/35 p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-ink-muted">السعر</p>
                <p className="text-2xl font-bold text-navy dark:text-gold tabular-nums">
                  {formatPriceIqd(property.priceIqd)}
                </p>
              </div>
              {property.isNegotiable ? (
                <Badge tone="gold">قابل للتفاوض</Badge>
              ) : null}
            </div>

            {/* Highlighted Purpose & Type Tiles */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-gold px-4 py-3.5 text-center text-[#070E19]">
                <Tag className="mx-auto h-4 w-4 mb-1" />
                <p className="text-[11px] font-medium opacity-80">نوع الإعلان</p>
                <p className="text-base font-bold">
                  {PROPERTY_PURPOSE_LABELS[property.purpose]}
                </p>
              </div>
              <div className="rounded-2xl bg-navy px-4 py-3.5 text-center text-white border border-line">
                <Building2 className="mx-auto h-4 w-4 mb-1 text-gold" />
                <p className="text-[11px] font-medium text-white/70">نوع العقار</p>
                <p className="text-base font-bold">
                  {PROPERTY_TYPE_LABELS[property.propertyType]}
                </p>
              </div>
            </div>

            {/* Dimensions & Specs Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-1">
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
                <Layers className="mx-auto h-4 w-4 text-gold" />
                <p className="mt-1 text-xs text-ink-muted">الطوابق</p>
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {property.floors ?? "—"}
                </p>
              </div>
            </div>

            {(property.frontageMeters || property.deedType) ? (
              <div className="flex flex-wrap gap-3 text-xs text-ink-secondary pt-1">
                {property.frontageMeters ? (
                  <span className="rounded-xl bg-surface-muted px-3 py-1.5">
                    الواجهة: {property.frontageMeters} م
                  </span>
                ) : null}
                {property.deedType ? (
                  <span className="rounded-xl bg-surface-muted px-3 py-1.5">
                    نوع السند: {property.deedType}
                  </span>
                ) : null}
              </div>
            ) : null}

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

        {/* Side Contact & Map Panel */}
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
                {!property.managedByAdmin && officeSlug ? (
                  <Link
                    href={`/o/${officeSlug}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-gold hover:underline"
                  >
                    <span>زيارة صفحة المكتب</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                ) : null}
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
                  <p dir="ltr">
                    {property.location.lat.toFixed(5)}, {property.location.lng.toFixed(5)}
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
