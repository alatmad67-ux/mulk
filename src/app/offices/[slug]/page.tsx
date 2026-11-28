import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Building2, MapPin, Phone, ShieldCheck } from "lucide-react";
import { fetchActiveOfficeBySlug } from "@/lib/data/public-queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyCard } from "@/components/properties/property-card";

async function OfficeProfileContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ slug: string }>;
}) {
  const { slug } = await paramsPromise;
  const decodedSlug = decodeURIComponent(slug);
  const result = await fetchActiveOfficeBySlug(decodedSlug);

  if (!result.configured) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="صفحة المكتب بانتظار تهيئة قاعدة البيانات"
        description="أكمل إعداد Firebase Admin لعرض بيانات المكتب المعتمدة وعقاراته."
      />
    );
  }

  const { office, listings } = result.data;
  if (!office) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <Link
        href="/offices"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
      >
        <ArrowRight className="h-4 w-4" />
        <span>جميع المكاتب المعتمدة</span>
      </Link>

      <Card className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-navy text-gold">
              {office.logoUrl ? (
                <Image
                  src={office.logoUrl}
                  alt={office.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <Building2 className="h-7 w-7" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-ink">{office.name}</h1>
                <Badge tone="success">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>مكتب معتمد</span>
                </Badge>
              </div>
              <p className="inline-flex items-center gap-1.5 text-sm text-ink-secondary">
                <MapPin className="h-4 w-4 text-gold" />
                <span>
                  {office.district}
                  {office.address ? ` — ${office.address}` : ""}
                </span>
              </p>
            </div>
          </div>

          {office.phone ? (
            <div className="inline-flex items-center gap-2 rounded-2xl bg-surface-muted px-4 py-2.5 text-sm font-medium text-ink tabular-nums">
              <Phone className="h-4 w-4 text-gold" />
              <span>{office.phone}</span>
            </div>
          ) : null}
        </div>

        {office.bio ? (
          <p className="text-sm leading-relaxed text-ink-secondary border-t border-line pt-4">
            {office.bio}
          </p>
        ) : null}
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-ink">عقارات المكتب المعتمدة</h2>
        {listings.length === 0 ? (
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
        )}
      </div>
    </div>
  );
}

export default function OfficePublicPage(props: PageProps<"/offices/[slug]">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 pb-24 md:pb-14">
      <Suspense
        fallback={
          <div className="space-y-5">
            <div className="h-44 animate-pulse rounded-3xl bg-surface-muted" />
            <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
          </div>
        }
      >
        <OfficeProfileContent paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
