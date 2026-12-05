"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Info,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  ShieldCheck,
  Star,
} from "lucide-react";
import { cn, formatArabicDate } from "@/lib/utils";
import type { PropertyListing, RealEstateOffice } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyCard } from "@/components/properties/property-card";

type OfficeTab = "overview" | "listings" | "services" | "reviews" | "about";

interface OfficePublicViewProps {
  office: RealEstateOffice;
  listings: PropertyListing[];
}

function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits.slice(1);
  if (digits.startsWith("07")) return `964${digits.slice(1)}`;
  return digits;
}

export function OfficePublicView({ office, listings }: OfficePublicViewProps) {
  const [tab, setTab] = useState<OfficeTab>("overview");
  const [copied, setCopied] = useState(false);

  const publicUrl = `https://mulk-kb.vercel.app/o/${encodeURIComponent(office.slug)}`;
  const hasLocation =
    Boolean(office.location?.lat && office.location?.lng) ||
    Boolean(office.district);
  const mapsUrl =
    office.location?.lat && office.location?.lng
      ? `https://www.google.com/maps/search/?api=1&query=${office.location.lat},${office.location.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${office.name} ${office.district} كربلاء العراق`
        )}`;

  const publishedCount = listings.length;
  const soldOrRentedCount = listings.filter(
    (p) => p.availabilityStatus === "sold" || p.availabilityStatus === "rented"
  ).length;
  const hasRealRatings =
    typeof office.reviewsCount === "number" &&
    office.reviewsCount > 0 &&
    typeof office.ratingAverage === "number";

  async function handleShareOffice() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `${office.name} | مُلك`,
          text: `تصفح عقارات ${office.name} في كربلاء المقدسة عبر منصة مُلك`,
          url: publicUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const tabs: Array<{ key: OfficeTab; label: string }> = [
    { key: "overview", label: "نظرة عامة" },
    { key: "listings", label: `العقارات (${publishedCount})` },
    { key: "services", label: "الخدمات" },
    { key: "reviews", label: "التقييمات" },
    { key: "about", label: "عن المكتب" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/offices"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
        >
          <ArrowRight className="h-4 w-4" />
          <span>جميع المكاتب المعتمدة</span>
        </Link>

        <Button type="button" variant="secondary" size="sm" onClick={handleShareOffice}>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Share2 className="h-3.5 w-3.5 text-gold" />
          )}
          <span>{copied ? "تم نسخ الرابط" : "مشاركة المكتب"}</span>
        </Button>
      </div>

      {/* Office Cover & Identity Header */}
      <Card className="overflow-hidden p-0">
        <div className="relative h-36 sm:h-48 w-full bg-gradient-to-br from-navy via-[#13294B] to-[#081222]">
          {office.coverUrl ? (
            <Image
              src={office.coverUrl}
              alt={`غلاف ${office.name}`}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 1200px"
              className="object-cover"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
        </div>

        <div className="px-4 pb-5 sm:px-6 sm:pb-6 space-y-5">
          <div className="-mt-10 sm:-mt-12 relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="relative flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 items-center justify-center overflow-hidden rounded-3xl border-4 border-surface bg-navy text-gold shadow-lg">
                {office.logoUrl ? (
                  <Image
                    src={office.logoUrl}
                    alt={office.name}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                ) : (
                  <Building2 className="h-9 w-9" />
                )}
              </div>

              <div className="space-y-1 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-ink">
                    {office.name}
                  </h1>
                  {office.verifiedByAdmin ? (
                    <Badge tone="gold">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>موثّق</span>
                    </Badge>
                  ) : null}
                </div>

                {hasRealRatings ? (
                  <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                    <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                    <span className="font-bold text-ink tabular-nums">
                      {office.ratingAverage!.toFixed(1)}
                    </span>
                    <span>({office.reviewsCount} تقييم)</span>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-gold" />
                    <span>
                      {office.governorate ? `${office.governorate} - ` : ""}
                      {office.district}
                      {office.address ? ` (${office.address})` : ""}
                    </span>
                  </span>
                  {office.establishedYear ? (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-gold" />
                      <span>تأسس عام {office.establishedYear}</span>
                    </span>
                  ) : null}
                  {office.licenseNumber ? (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-gold" />
                      <span>رقم الترخيص: {office.licenseNumber}</span>
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Authorized Contact Buttons */}
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
            {office.phone ? (
              <a
                href={`tel:${office.phone}`}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-muted/70 px-4 py-2.5 text-xs sm:text-sm font-semibold text-ink hover:border-gold/50 transition-colors"
              >
                <Phone className="h-4 w-4 text-gold" />
                <span>اتصال</span>
              </a>
            ) : null}

            {office.whatsapp || office.phone ? (
              <a
                href={`https://wa.me/${normalizeWhatsAppPhone(office.whatsapp || office.phone)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-muted/70 px-4 py-2.5 text-xs sm:text-sm font-semibold text-ink hover:border-emerald-500/50 transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-emerald-500" />
                <span>واتساب</span>
              </a>
            ) : null}

            {hasLocation ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-muted/70 px-4 py-2.5 text-xs sm:text-sm font-semibold text-ink hover:border-gold/50 transition-colors"
              >
                <MapPin className="h-4 w-4 text-gold" />
                <span>الموقع</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={handleShareOffice}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface-muted/70 px-4 py-2.5 text-xs sm:text-sm font-semibold text-ink hover:border-gold/50 transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Share2 className="h-4 w-4 text-gold" />
              )}
              <span>{copied ? "تم النسخ" : "مشاركة"}</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar border-b border-line">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              "shrink-0 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer",
              tab === item.key
                ? "border-gold text-gold"
                : "border-transparent text-ink-secondary hover:text-ink"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "overview" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4 text-center space-y-1">
              <p className="text-xs text-ink-muted">العقارات المنشورة</p>
              <p className="text-xl font-bold text-ink tabular-nums">
                {publishedCount}
              </p>
            </Card>
            <Card className="p-4 text-center space-y-1">
              <p className="text-xs text-ink-muted">صفقات منجزة</p>
              <p className="text-xl font-bold text-gold tabular-nums">
                {Math.max(soldOrRentedCount, office.stats?.completedDeals ?? 0)}
              </p>
            </Card>
            <Card className="p-4 text-center space-y-1">
              <p className="text-xs text-ink-muted">المنطقة</p>
              <p className="text-sm font-bold text-ink truncate">
                {office.district}
              </p>
            </Card>
            <Card className="p-4 text-center space-y-1">
              <p className="text-xs text-ink-muted">تاريخ الانضمام</p>
              <p className="text-xs font-bold text-ink">
                {formatArabicDate(office.createdAt)}
              </p>
            </Card>
          </div>

          {office.bio ? (
            <Card className="space-y-2">
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <Building2 className="h-4 w-4 text-gold" />
                <span>نبذة عن المكتب</span>
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                {office.bio}
              </p>
            </Card>
          ) : null}

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">أحدث عقارات المكتب</h2>
              {publishedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setTab("listings")}
                  className="text-xs font-semibold text-gold hover:underline cursor-pointer"
                >
                  عرض جميع العقارات ({publishedCount})
                </button>
              ) : null}
            </div>
            {publishedCount === 0 ? (
              <EmptyState
                icon={<Building2 className="h-6 w-6" />}
                title="لا توجد عقارات منشورة لهذا المكتب حالياً"
                description="ستظهر العقارات المعتمدة الخاصة بهذا المكتب هنا فور نشرها."
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {listings.slice(0, 6).map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tab === "listings" ? (
        publishedCount === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="لا توجد عقارات منشورة لهذا المكتب حالياً"
            description="ستظهر العقارات المعتمدة الخاصة بهذا المكتب هنا فور نشرها."
            action={
              <Link href="/properties">
                <Button variant="secondary" size="sm">
                  تصفح كافة عقارات كربلاء
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )
      ) : null}

      {tab === "services" ? (
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-ink">الخدمات العقارية للمكتب</h2>
          {office.services && office.services.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {office.services.map((srv) => (
                <Badge key={srv} tone="neutral">
                  {srv}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-secondary">
              الوساطة العقارية، تسويق العقارات، وتنسيق المعاينات الميدانية في{" "}
              {office.district} ومناطق كربلاء المقدسة.
            </p>
          )}
        </Card>
      ) : null}

      {tab === "reviews" ? (
        <Card className="space-y-2 text-center py-8">
          <Star className="mx-auto h-7 w-7 text-gold" />
          {hasRealRatings ? (
            <>
              <p className="text-lg font-bold text-ink tabular-nums">
                {office.ratingAverage!.toFixed(1)} / 5
              </p>
              <p className="text-xs text-ink-secondary">
                مبني على {office.reviewsCount} تقييم حقيقي موثّق.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-ink">
                لا توجد تقييمات منشورة لهذا المكتب بعد
              </p>
              <p className="text-xs text-ink-muted">
                تعرض منصة مُلك التقييمات الحقيقية الموثّقة فقط ولا تستخدم أرقاماً افتراضية.
              </p>
            </>
          )}
        </Card>
      ) : null}

      {tab === "about" ? (
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-ink flex items-center gap-2">
            <Info className="h-4 w-4 text-gold" />
            <span>معلومات المكتب المصرّح بها</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            <div className="rounded-2xl bg-surface-muted/60 p-3">
              <p className="text-xs text-ink-muted">اسم المكتب</p>
              <p className="font-semibold text-ink">{office.name}</p>
            </div>
            <div className="rounded-2xl bg-surface-muted/60 p-3">
              <p className="text-xs text-ink-muted">الموقع</p>
              <p className="font-semibold text-ink">
                {office.governorate ?? "كربلاء المقدسة"} — {office.district}
              </p>
            </div>
            {office.address ? (
              <div className="rounded-2xl bg-surface-muted/60 p-3">
                <p className="text-xs text-ink-muted">العنوان</p>
                <p className="font-semibold text-ink">{office.address}</p>
              </div>
            ) : null}
            {office.licenseNumber ? (
              <div className="rounded-2xl bg-surface-muted/60 p-3">
                <p className="text-xs text-ink-muted">رقم الإجازة العقارية</p>
                <p className="font-semibold text-ink" dir="ltr">
                  {office.licenseNumber}
                </p>
              </div>
            ) : null}
            {office.establishedYear ? (
              <div className="rounded-2xl bg-surface-muted/60 p-3">
                <p className="text-xs text-ink-muted">سنة التأسيس</p>
                <p className="font-semibold text-ink tabular-nums">
                  {office.establishedYear}
                </p>
              </div>
            ) : null}
            <div className="rounded-2xl bg-surface-muted/60 p-3">
              <p className="text-xs text-ink-muted">الرابط العام المباشر</p>
              <p className="text-xs font-semibold text-gold truncate" dir="ltr">
                {publicUrl}
              </p>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
