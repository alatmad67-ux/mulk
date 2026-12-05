import { Suspense } from "react";
import Link from "next/link";
import {
  Building,
  Building2,
  Camera,
  Castle,
  CheckCircle2,
  ClipboardList,
  Compass,
  Home,
  Landmark,
  ShieldCheck,
  Sparkles,
  Store,
  Trees,
  TrendingUp,
} from "lucide-react";
import { PROPERTY_TYPE_LABELS } from "@/lib/constants/karbala";
import {
  fetchHomeShowcaseProperties,
  fetchPlatformSettings,
} from "@/lib/data/public-queries";
import { formatPriceIqd } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyCard } from "@/components/properties/property-card";
import { PropertyFilters } from "@/components/properties/property-filters";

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
        description="تم ربط قاعدة البيانات بنجاح. ستظهر هنا العقارات المعتمدة فور إضافتها ومراجعتها من إدارة مُلك."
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
    <div className="space-y-12">
      {featured.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-gold" />
              <h2 className="text-xl sm:text-2xl font-bold text-ink">
                عقارات مميزة في كربلاء
              </h2>
            </div>
            <Link
              href="/properties"
              className="text-sm font-medium text-gold hover:underline"
            >
              عرض الكل
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </div>
      ) : null}

      {latest.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-bold text-ink">
              أحدث العقارات المضافة
            </h2>
            <Link
              href="/properties?sort=newest"
              className="text-sm font-medium text-gold hover:underline"
            >
              تصفح المزيد
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </div>
      ) : null}

      {mostViewed.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-gold" />
              <h2 className="text-xl sm:text-2xl font-bold text-ink">
                الأكثر مشاهدة
              </h2>
            </div>
            <Link
              href="/properties?sort=most_viewed"
              className="text-sm font-medium text-gold hover:underline"
            >
              الأكثر طلباً
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {mostViewed.map((property) => (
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
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {settings.data.packages.map((pkg) => (
        <Card key={pkg.code} interactive className="flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Badge tone={pkg.includesPhotography ? "gold" : "navy"}>
                {pkg.includesPhotography ? "إعلان + تصوير احترافي" : "إعلان قياسي"}
              </Badge>
              <span className="text-xl font-bold text-navy dark:text-gold tabular-nums">
                {formatPriceIqd(pkg.priceIqd)}
              </span>
            </div>
            <h3 className="text-lg font-bold text-ink">{pkg.nameAr}</h3>
            <p className="text-sm leading-relaxed text-ink-secondary">
              {pkg.descriptionAr}
            </p>
            <ul className="space-y-2 pt-2">
              {pkg.featuresAr.map((feat) => (
                <li
                  key={feat}
                  className="flex items-center gap-2 text-xs sm:text-sm text-ink-secondary"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-gold" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
          <Link href="/packages" className="block">
            <Button variant="secondary" className="w-full">
              تفاصيل الباقة والدفع
            </Button>
          </Link>
        </Card>
      ))}
    </div>
  );
}

const QUICK_TYPE_LINKS = [
  { key: "house", label: PROPERTY_TYPE_LABELS.house, icon: Home },
  { key: "villa", label: PROPERTY_TYPE_LABELS.villa, icon: Castle },
  { key: "apartment", label: PROPERTY_TYPE_LABELS.apartment, icon: Building2 },
  { key: "land", label: PROPERTY_TYPE_LABELS.land, icon: Landmark },
  { key: "commercial", label: PROPERTY_TYPE_LABELS.commercial, icon: Store },
  { key: "building", label: PROPERTY_TYPE_LABELS.building, icon: Building },
  { key: "farm", label: PROPERTY_TYPE_LABELS.farm, icon: Trees },
] as const;

export default function HomePage() {
  return (
    <div className="space-y-8 sm:space-y-12 pb-14 md:pb-12">
      {/* Compact Mobile-First Header & Search */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-navy/[0.04] via-transparent to-transparent dark:from-navy/40">
        <div className="mx-auto max-w-7xl px-4 pt-5 pb-6 sm:px-6 sm:pt-8 sm:pb-8 lg:px-8 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-2">
              <Badge tone="gold">
                <Compass className="h-3.5 w-3.5" />
                <span>عقارات كربلاء المقدسة</span>
              </Badge>

              <h1 className="text-2xl sm:text-4xl font-bold leading-snug tracking-tight text-ink">
                منصة <span className="text-gold font-[family-name:var(--font-display)]">مُلك</span>{" "}
                للعقارات الموثوقة في كربلاء
              </h1>

              <p className="text-sm sm:text-base text-ink-secondary">
                عقارات سكنية وتجارية للبيع والإيجار بإشراف إداري مباشر ومكاتب معتمدة.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link href="/properties?purpose=sale">
                <Button variant="secondary" size="sm">
                  عقارات للبيع
                </Button>
              </Link>
              <Link href="/properties?purpose=rent">
                <Button variant="secondary" size="sm">
                  عقارات للإيجار
                </Button>
              </Link>
              <Link href="/request-property">
                <Button variant="primary" size="sm">
                  <ClipboardList className="h-4 w-4" />
                  <span>اطلب عقاراً</span>
                </Button>
              </Link>
            </div>
          </div>

          <PropertyFilters compact />

          {/* Quick Property Type Strip */}
          <div
            aria-label="تصفح حسب نوع العقار"
            className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            <Link
              href="/properties"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-gold/40 bg-gold-soft px-3.5 py-2 text-xs font-semibold text-navy dark:text-gold transition-colors hover:border-gold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>جميع العقارات</span>
            </Link>
            {QUICK_TYPE_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  href={`/properties?propertyType=${item.key}`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-gold/50 hover:text-ink"
                >
                  <Icon className="h-3.5 w-3.5 text-gold" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dynamic Listings Showcase (Featured, Latest, Most Viewed near top) */}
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

      {/* Compact Services & Request CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg sm:text-2xl font-bold text-ink">
              خدمات مُلك في كربلاء
            </h2>
            <p className="text-xs sm:text-sm text-ink-secondary">
              مراجعة كل إعلان قبل النشر، مكاتب عقارية معتمدة، وطلب عقار مخصص.
            </p>
          </div>
          <Link href="/offices" className="text-xs sm:text-sm font-medium text-gold hover:underline">
            تصفح المكاتب العقارية المعتمدة
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card interactive className="space-y-2 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-ink">
              مراجعة قبل النشر
            </h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              مراجعة إدارية لكل إعلان للتحقق من وضوح البيانات والأسعار في كربلاء.
            </p>
          </Card>

          <Card interactive className="space-y-2 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-ink">
              مكاتب كربلاء المعتمدة
            </h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              مكاتب عقارية موثقة وصفحات مخصصة لكل مكتب بعد الاعتماد الإداري.
            </p>
          </Card>

          <Card interactive className="space-y-2 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <Camera className="h-5 w-5" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-ink">
              تصوير احترافي للعقار
            </h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              حجز جلسة تصوير احترافية لإبراز تفاصيل العقار وتسريع البيع أو الإيجار.
            </p>
          </Card>

          <Card interactive className="space-y-2 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <ClipboardList className="h-5 w-5" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-ink">
              ميزة «اطلب عقاراً»
            </h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              أضف مواصفاتك وميزانيتك ليصلك إشعار فوري عند توفر عقار مطابق.
            </p>
          </Card>
        </div>
      </section>

      {/* Packages Preview */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-ink">
              باقات الإعلان والتصوير
            </h2>
            <p className="text-sm text-ink-secondary">
              باقات مبدئية مرنة قابلة للتعديل من لوحة المدير العام، وتبقى
              الإعلانات فعالة حتى إتمام البيع أو الإيجار.
            </p>
          </div>
          <Link
            href="/packages"
            className="text-sm font-medium text-gold hover:underline"
          >
            عرض التفاصيل الكاملة
          </Link>
        </div>

        <Suspense
          fallback={
            <div className="grid gap-5 md:grid-cols-2">
              <div className="h-60 animate-pulse rounded-3xl bg-surface-muted" />
              <div className="h-60 animate-pulse rounded-3xl bg-surface-muted" />
            </div>
          }
        >
          <PackagesPreviewSection />
        </Suspense>
      </section>
    </div>
  );
}
