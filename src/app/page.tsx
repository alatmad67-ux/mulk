import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  Camera,
  CheckCircle2,
  ClipboardList,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  fetchActiveOffices,
  fetchActivePromoBanners,
  fetchHomeShowcaseProperties,
  fetchPlatformSettings,
} from "@/lib/data/public-queries";
import { formatPriceIqd } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CategoryStrip } from "@/components/home/category-strip";
import { HomeGreeting } from "@/components/home/home-greeting";
import { PromoBannerCarousel } from "@/components/home/promo-banner-carousel";
import { PropertyCard } from "@/components/properties/property-card";
import { PropertyFilters } from "@/components/properties/property-filters";

async function HomeBannersSection() {
  const activeBanners = await fetchActivePromoBanners();

  if (activeBanners.length === 0) {
    return null;
  }

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <PromoBannerCarousel banners={activeBanners} />
    </section>
  );
}

async function HomeOfficesSection() {
  const officesResult = await fetchActiveOffices();
  if (!officesResult.configured || officesResult.data.length === 0) {
    return null;
  }

  const featuredOffices = officesResult.data.slice(0, 6);

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-gold" />
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-ink">
              المكاتب العقارية المعتمدة
            </h2>
            <p className="text-xs text-ink-muted">
              مكاتب موثوقة في كربلاء المقدسة
            </p>
          </div>
        </div>
        <Link
          href="/offices"
          className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:border-gold/50 hover:text-gold transition-colors"
        >
          عرض الكل
        </Link>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar snap-x sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible sm:pb-0">
        {featuredOffices.map((office) => (
          <Link
            key={office.id}
            href={`/o/${encodeURIComponent(office.slug)}`}
            className="snap-start w-[80vw] max-w-[310px] shrink-0 sm:w-auto sm:max-w-none block"
          >
            <Card interactive className="h-full overflow-hidden p-0">
              <div className="relative h-24 w-full bg-gradient-to-br from-navy to-[#13294B]">
                {office.coverUrl ? (
                  <Image
                    src={office.coverUrl}
                    alt={office.name}
                    fill
                    loading="lazy"
                    sizes="320px"
                    className="object-cover"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute top-2.5 right-2.5">
                  {office.verifiedByAdmin ? (
                    <Badge tone="gold">
                      <ShieldCheck className="h-3 w-3" />
                      <span>موثّق</span>
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div className="p-4 -mt-7 relative space-y-2">
                <div className="flex items-end gap-3">
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-surface bg-navy text-gold shadow-md">
                    {office.logoUrl ? (
                      <Image
                        src={office.logoUrl}
                        alt={office.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    ) : (
                      <Building2 className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 pt-2">
                    <h3 className="truncate text-sm font-bold text-ink">
                      {office.name}
                    </h3>
                    <p className="inline-flex items-center gap-1 text-[11px] text-ink-secondary">
                      <MapPin className="h-3 w-3 text-gold" />
                      <span className="truncate">{office.district}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-line pt-2.5 text-[11px] text-ink-muted">
                  <span>{office.stats?.activeListings ?? 0} عقار منشور</span>
                  <span className="font-semibold text-gold">زيارة المكتب &larr;</span>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}

async function HomeShowcaseSection() {
  const showcase = await fetchHomeShowcaseProperties();

  if (!showcase.configured) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="العقارات غير متوفرة مؤقتاً"
        description="تعذر تحميل قائمة العقارات حالياً، يمكنك استعراض الباقات أو إرسال طلب عقار وسنتواصل معك."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/packages">
              <Button variant="primary" size="sm">
                استعراض باقات النشر
              </Button>
            </Link>
            <Link href="/request-property">
              <Button variant="secondary" size="sm">
                اطلب عقاراً
              </Button>
            </Link>
          </div>
        }
      />
    );
  }

  const { featured, latest, mostViewed } = showcase.data;
  const hasAny = featured.length > 0 || latest.length > 0 || mostViewed.length > 0;

  if (!hasAny) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="لا توجد عقارات منشورة حالياً"
        description="ستظهر هنا العقارات المعتمدة فور إضافتها ومراجعتها من إدارة مُلك."
        action={
          <Link href="/request-property">
            <Button variant="primary" size="sm">
              سجّل طلبك في «اطلب عقاراً»
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-8 sm:space-y-10">
      {featured.length > 0 ? (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-gold" />
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-ink">
                  العقارات المميزة
                </h2>
                <p className="text-xs text-ink-muted">
                  أفضل العقارات المختارة في كربلاء
                </p>
              </div>
            </div>
            <Link
              href="/properties"
              className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:border-gold/50 hover:text-gold transition-colors"
            >
              عرض الكل
            </Link>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar snap-x sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible sm:pb-0">
            {featured.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                className="snap-start w-[82vw] max-w-[330px] shrink-0 sm:w-auto sm:max-w-none"
              />
            ))}
          </div>
        </div>
      ) : null}

      {latest.length > 0 ? (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-ink">
              أحدث العقارات في كربلاء
            </h2>
            <Link
              href="/properties?sort=newest"
              className="text-xs font-semibold text-gold hover:underline"
            >
              المزيد
            </Link>
          </div>
          <div className="grid gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </div>
      ) : null}

      {mostViewed.length > 0 ? (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-gold" />
              <h2 className="text-lg sm:text-xl font-bold text-ink">
                الأكثر مشاهدة
              </h2>
            </div>
            <Link
              href="/properties?sort=most_viewed"
              className="text-xs font-semibold text-gold hover:underline"
            >
              تصفح الكل
            </Link>
          </div>
          <div className="grid gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {mostViewed.slice(0, 3).map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

async function PackagesPreviewSection() {
  const settings = await fetchPlatformSettings();
  const packages = settings.data.packages.filter((p) => p.isActive);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {packages.map((pkg) => (
        <Card
          key={pkg.code}
          interactive
          className="flex flex-col justify-between space-y-4 p-5"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <Badge tone={pkg.includesPhotography ? "gold" : "navy"}>
                {pkg.includesPhotography ? "تصوير احترافي" : "إعلان قياسي"}
              </Badge>
              <span className="text-base font-bold text-gold tabular-nums">
                {formatPriceIqd(pkg.priceIqd)}
              </span>
            </div>

            <h3 className="text-base sm:text-lg font-bold text-ink">{pkg.nameAr}</h3>
            <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
              {pkg.descriptionAr}
            </p>

            <ul className="space-y-1.5 pt-1">
              {pkg.featuresAr.map((feat) => (
                <li
                  key={feat}
                  className="flex items-center gap-2 text-xs text-ink-secondary"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-gold" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link href="/properties/new">
            <Button
              variant={pkg.includesPhotography ? "primary" : "secondary"}
              size="sm"
              className="w-full"
            >
              أضف عقارك الآن
            </Button>
          </Link>
        </Card>
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="space-y-6 sm:space-y-9 pb-20 md:pb-12">
      {/* Compact Top Greeting + Search + Categories */}
      <section className="border-b border-line bg-gradient-to-b from-navy/[0.04] via-transparent to-transparent dark:from-navy/40">
        <div className="mx-auto max-w-7xl px-4 pt-4 pb-5 sm:px-6 sm:pt-6 sm:pb-6 lg:px-8 space-y-4">
          <HomeGreeting />
          <PropertyFilters compact />
          <CategoryStrip activeType="all" />
        </div>
      </section>

      {/* Active Promotional Banners (renders ONLY when real active banners exist) */}
      <Suspense fallback={null}>
        <HomeBannersSection />
      </Suspense>

      {/* Featured, Latest & Most Viewed Properties */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
              <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
              <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
            </div>
          }
        >
          <HomeShowcaseSection />
        </Suspense>
      </section>

      {/* Featured Approved Real Estate Offices */}
      <Suspense fallback={null}>
        <HomeOfficesSection />
      </Suspense>

      {/* Quick Request & Trust Pillars */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-ink">
              لماذا منصة مُلك؟
            </h2>
            <p className="text-xs text-ink-secondary">
              مراجعة إدارية، مكاتب معتمدة، وتجربة موثوقة في كربلاء المقدسة.
            </p>
          </div>
          <Link href="/request-property">
            <Button variant="primary" size="sm">
              <ClipboardList className="h-4 w-4" />
              <span>اطلب عقاراً بمواصفاتك</span>
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="p-4 text-center space-y-2">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-gold-soft text-gold">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-ink">موثوق</h3>
            <p className="text-[11px] leading-relaxed text-ink-secondary">
              مراجعة إدارية لكل إعلان قبل النشر.
            </p>
          </Card>

          <Card className="p-4 text-center space-y-2">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-gold-soft text-gold">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-ink">مكاتب معتمدة</h3>
            <p className="text-[11px] leading-relaxed text-ink-secondary">
              دليل موثق للمكاتب العقارية في كربلاء.
            </p>
          </Card>

          <Card className="p-4 text-center space-y-2">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-gold-soft text-gold">
              <Camera className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-ink">تصوير احترافي</h3>
            <p className="text-[11px] leading-relaxed text-ink-secondary">
              حجز جلسة تصوير لإظهار العقار بأفضل صورة.
            </p>
          </Card>

          <Card className="p-4 text-center space-y-2">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-gold-soft text-gold">
              <ClipboardList className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-ink">اطلب عقاراً</h3>
            <p className="text-[11px] leading-relaxed text-ink-secondary">
              تنبيه فوري عند توفر عقار يطابق ميزانيتك.
            </p>
          </Card>
        </div>
      </section>

      {/* Packages Preview */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-ink">
              باقات الإعلان والتصوير
            </h2>
            <p className="text-xs text-ink-secondary">
              تبقى الإعلانات فعالة حتى إتمام البيع أو الإيجار.
            </p>
          </div>
          <Link
            href="/packages"
            className="text-xs font-semibold text-gold hover:underline"
          >
            عرض التفاصيل
          </Link>
        </div>

        <Suspense
          fallback={
            <div className="grid gap-4 md:grid-cols-2">
              <div className="h-52 animate-pulse rounded-3xl bg-surface-muted" />
              <div className="h-52 animate-pulse rounded-3xl bg-surface-muted" />
            </div>
          }
        >
          <PackagesPreviewSection />
        </Suspense>
      </section>
    </div>
  );
}
