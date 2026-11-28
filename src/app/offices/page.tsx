import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Building2, MapPin, ShieldCheck } from "lucide-react";
import { fetchActiveOffices } from "@/lib/data/public-queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

async function OfficesList() {
  const result = await fetchActiveOffices();

  if (!result.configured) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="دليل المكاتب بانتظار تهيئة قاعدة البيانات"
        description="ستظهر هنا المكاتب العقارية المعتمدة في كربلاء المقدسة فور ربط Firebase وموافقة المدير العام عليها."
        action={
          <Link href="/auth/register?role=office">
            <Button variant="primary" size="sm">
              تقديم طلب تسجيل مكتب عقاري
            </Button>
          </Link>
        }
      />
    );
  }

  if (result.data.length === 0) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="لا توجد مكاتب عقارية معتمدة بعد"
        description="يمكن لأصحاب المكاتب العقارية في كربلاء التقديم الآن عبر تسجيل حساب مكتب، وسيتم تفعيله بعد مراجعة الإدارة."
        action={
          <Link href="/auth/register?role=office">
            <Button variant="primary" size="sm">
              تسجيل مكتب عقاري
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {result.data.map((office) => (
        <Link
          key={office.id}
          href={`/offices/${office.slug}`}
          className="block"
        >
          <Card interactive className="h-full space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-navy text-gold">
                {office.logoUrl ? (
                  <Image
                    src={office.logoUrl}
                    alt={office.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <Building2 className="h-6 w-6" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate text-base font-bold text-ink">
                    {office.name}
                  </h2>
                  <ShieldCheck className="h-4 w-4 shrink-0 text-gold" />
                </div>
                <p className="inline-flex items-center gap-1 text-xs text-ink-secondary">
                  <MapPin className="h-3.5 w-3.5 text-gold" />
                  <span>{office.district}</span>
                </p>
              </div>
            </div>

            <p className="line-clamp-2 text-sm text-ink-secondary">
              {office.bio || "مكتب عقاري معتمد ضمن شبكة مُلك في كربلاء المقدسة."}
            </p>

            <div className="flex items-center justify-between border-t border-line pt-3 text-xs text-ink-muted">
              <Badge tone="success">مكتب معتمد</Badge>
              <span className="tabular-nums">
                {office.stats?.activeListings ?? 0} إعلان نشط
              </span>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  );
}

export default function OfficesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">
            المكاتب العقارية المعتمدة في كربلاء
          </h1>
          <p className="text-sm text-ink-secondary">
            حساب واحد لكل مكتب عقاري، يتم التحقق منه واعتماده من قبل المدير العام.
          </p>
        </div>

        <Link href="/auth/register?role=office">
          <Button variant="primary" size="sm">
            تسجيل مكتب عقاري
          </Button>
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="h-48 animate-pulse rounded-3xl bg-surface-muted" />
            <div className="h-48 animate-pulse rounded-3xl bg-surface-muted" />
            <div className="h-48 animate-pulse rounded-3xl bg-surface-muted" />
          </div>
        }
      >
        <OfficesList />
      </Suspense>
    </div>
  );
}
