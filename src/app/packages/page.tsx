import { Suspense } from "react";
import Link from "next/link";
import { Camera, CheckCircle2, CreditCard, ShieldCheck, Wallet } from "lucide-react";
import { fetchPlatformSettings } from "@/lib/data/public-queries";
import { formatPriceIqd } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

async function PackagesContent() {
  const settingsResult = await fetchPlatformSettings();
  const settings = settingsResult.data;

  return (
    <div className="space-y-8">
      <div className="grid gap-6 md:grid-cols-2">
        {settings.packages.map((pkg) => (
          <Card
            key={pkg.code}
            interactive
            className="flex flex-col justify-between space-y-6"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={pkg.includesPhotography ? "gold" : "navy"}>
                  {pkg.includesPhotography ? "إعلان + تصوير احترافي" : "إعلان قياسي"}
                </Badge>
                <span className="text-2xl font-bold text-navy dark:text-gold tabular-nums">
                  {formatPriceIqd(pkg.priceIqd)}
                </span>
              </div>

              <h2 className="text-xl font-bold text-ink">{pkg.nameAr}</h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                {pkg.descriptionAr}
              </p>

              <ul className="space-y-2.5 border-t border-line pt-4">
                {pkg.featuresAr.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-center gap-2.5 text-sm text-ink-secondary"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-gold" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link href="/auth/register?role=owner" className="block">
              <Button
                variant={pkg.includesPhotography ? "gold" : "primary"}
                className="w-full"
              >
                {pkg.includesPhotography ? (
                  <>
                    <Camera className="h-4 w-4" />
                    <span>بدء إعلان مع تصوير احترافي</span>
                  </>
                ) : (
                  <span>ابدأ بهذه الباقة</span>
                )}
              </Button>
            </Link>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-5 w-5 text-gold" />
            <h3 className="text-base font-bold text-ink">
              آلية الدفع الحالية والمستقبلية
            </h3>
          </div>
          <p className="text-sm leading-relaxed text-ink-secondary">
            تدعم المنصة حالياً الدفع اليدوي الموثّق عبر مراجعة الإدارة (نقداً أو
            حوالة مع إرفاق وصل). تم تجهيز البنية البرمجية لدعم بوابات الدفع
            الإلكتروني مستقبلاً دون تفعيل أي بوابة غير مهيأة أمنياً.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge tone="success">
              الدفع اليدوي: {settings.paymentGateways.manualEnabled ? "مفعّل" : "متوقف"}
            </Badge>
            <Badge tone="neutral">
              <CreditCard className="h-3.5 w-3.5" />
              <span>
                الدفع الإلكتروني:{" "}
                {settings.paymentGateways.electronicEnabled
                  ? "مفعّل"
                  : "معطّل لحين التهيئة الآمنة"}
              </span>
            </Badge>
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-gold" />
            <h3 className="text-base font-bold text-ink">
              استمرار الإعلان والتذكير الدوري
            </h3>
          </div>
          <p className="text-sm leading-relaxed text-ink-secondary">
            لا تنتهي صلاحية الإعلان بمدة قصيرة تعسفية؛ يبقى الإعلان فعالاً حتى
            البيع أو الإيجار، مع إرسال تذكير دوري كل{" "}
            <strong className="text-ink tabular-nums">
              {settings.availabilityReminderDays} يوماً
            </strong>{" "}
            لتأكيد توفر العقار والحفاظ على جودة المنصة.
          </p>
        </Card>
      </div>
    </div>
  );
}

export default function PackagesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-14">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">
          باقات الإعلان والتصوير الاحترافي
        </h1>
        <p className="text-sm text-ink-secondary">
          الأسعار الأولية المعتمدة في منصة مُلك وقابلة للتعديل المباشر من لوحة
          المدير العام.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="grid gap-6 md:grid-cols-2">
            <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
            <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
          </div>
        }
      >
        <PackagesContent />
      </Suspense>
    </div>
  );
}
