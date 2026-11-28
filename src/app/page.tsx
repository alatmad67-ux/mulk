import { Suspense } from "react";
import Link from "next/link";
import {
  Building2,
  Camera,
  CheckCircle2,
  ClipboardList,
  Compass,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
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
        title="المنصة جاهزة للربط مع قاعدة بيانات Firestore"
        description="لا تُعرض بيانات عقارية وهمية هنا. بمجرد إضافة مفاتيح Firebase في ملف البيئة واعتماد الإعلانات، ستظهر العقارات المميزة والأحدث والأكثر مشاهدة تلقائياً."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/packages">
              <Button variant="primary" size="sm">
                استعراض باقات النشر
              </Button>
            </Link>
            <Link href="/auth/register">
              <Button variant="secondary" size="sm">
                إنشاء حساب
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

export default function HomePage() {
  return (
    <div className="space-y-14 pb-24 md:pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-navy/[0.04] via-transparent to-transparent dark:from-navy/40">
        <div className="mx-auto max-w-7xl px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16 lg:px-8 space-y-8">
          <div className="max-w-3xl space-y-4">
            <Badge tone="gold">
              <Compass className="h-3.5 w-3.5" />
              <span>عقارات كربلاء المقدسة</span>
            </Badge>

            <h1 className="text-3xl sm:text-5xl font-bold leading-[1.2] tracking-tight text-ink">
              منصة <span className="text-gold font-[family-name:var(--font-display)]">مُلك</span>{" "}
              للعقارات الموثوقة في كربلاء المقدسة
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-ink-secondary">
              تصفح العقارات السكنية والتجارية للبيع والإيجار في أحياء كربلاء،
              تواصل مع مكاتب عقارية معتمدة، أو اترك إدارة المعاينات والصفقات لفريق
              مُلك مع مراجعة دقيقة لكل إعلان قبل النشر.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/properties">
                <Button variant="primary" size="lg">
                  تصفح العقارات
                </Button>
              </Link>
              <Link href="/request-property">
                <Button variant="secondary" size="lg">
                  <ClipboardList className="h-4 w-4 text-gold" />
                  <span>اطلب عقاراً بمواصفاتك</span>
                </Button>
              </Link>
            </div>
          </div>

          <PropertyFilters compact />
        </div>
      </section>

      {/* Dynamic Listings Showcase */}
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

      {/* Core Platform Pillars */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-xl sm:text-2xl font-bold text-ink">
            تجربة عقارية مبنية على الثقة والوضوح
          </h2>
          <p className="text-sm text-ink-secondary">
            تصميم عملي يخدم الزبون وصاحب العقار والمكتب العقاري بإشراف إداري مباشر.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card interactive className="space-y-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-ink">
              مراجعة قبل النشر
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
              كل إعلان عقاري يمر بمراجعة إدارة مُلك للتأكد من وضوح البيانات
              والمصداقية قبل ظهوره للزوار.
            </p>
          </Card>

          <Card interactive className="space-y-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-ink">
              مكاتب كربلاء المعتمدة
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
              حساب واحد لكل مكتب مع صفحة عامة وموافقة إدارية مسبقة وإدارة واضحة
              للاتفاقيات والعمولات.
            </p>
          </Card>

          <Card interactive className="space-y-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <Camera className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-ink">
              حجز تصوير احترافي
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
              إمكانية حجز جلسة تصوير احترافية لإظهار العقار بأعلى جودة وزيادة
              فرص البيع أو الإيجار.
            </p>
          </Card>

          <Card interactive className="space-y-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-soft text-gold">
              <ClipboardList className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-ink">
              قسم «اطلب عقاراً»
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
              سجّل مواصفاتك وميزانيتك والأحياء المفضلة في كربلاء ليصلك تنبيه
              عند توفر العقار المطابق.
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
