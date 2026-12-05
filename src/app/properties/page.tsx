import { Suspense } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { fetchApprovedProperties } from "@/lib/data/public-queries";
import type { PropertyPurpose, PropertyType } from "@/types/domain";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertyCard } from "@/components/properties/property-card";
import { PropertyFilters } from "@/components/properties/property-filters";

type RawSearchParams = Record<string, string | string[] | undefined>;

function readSingle(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function readNum(value: string | string[] | undefined): number | undefined {
  const str = readSingle(value);
  if (!str) return undefined;
  const num = Number(str);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

async function PropertiesResults({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<RawSearchParams>;
}) {
  const sp = await searchParamsPromise;
  const q = readSingle(sp.q);
  const purposeRaw = readSingle(sp.purpose);
  const typeRaw = readSingle(sp.type) ?? readSingle(sp.propertyType);
  const district = readSingle(sp.district);
  const minPrice = readNum(sp.minPrice);
  const maxPrice = readNum(sp.maxPrice);
  const minArea = readNum(sp.minArea);
  const bedrooms = readNum(sp.bedrooms);
  const sortRaw = readSingle(sp.sort);

  const purpose =
    purposeRaw === "sale" || purposeRaw === "rent"
      ? (purposeRaw as PropertyPurpose)
      : undefined;
  const propertyType = (
    ["house", "apartment", "villa", "land", "commercial", "building", "farm"] as const
  ).includes(typeRaw as PropertyType)
    ? (typeRaw as PropertyType)
    : undefined;
  const sort =
    sortRaw === "most_viewed" || sortRaw === "price_asc" || sortRaw === "price_desc"
      ? sortRaw
      : "newest";

  const result = await fetchApprovedProperties({
    q,
    purpose,
    propertyType,
    district,
    minPrice,
    maxPrice,
    minArea,
    bedrooms,
    sort,
  });

  return (
    <div className="space-y-6">
      <PropertyFilters
        initial={{
          q,
          purpose: purposeRaw,
          propertyType: typeRaw,
          district,
          minPrice: readSingle(sp.minPrice),
          maxPrice: readSingle(sp.maxPrice),
          minArea: readSingle(sp.minArea),
          bedrooms: readSingle(sp.bedrooms),
          sort,
        }}
      />

      {!result.configured ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="العقارات غير متوفرة مؤقتاً"
          description="تعذر الاتصال بقائمة العقارات حالياً، يرجى تحديث الصفحة بعد قليل."
        />
      ) : result.data.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="لا توجد عقارات مطابقة لخيارات البحث الحالية"
          description="جرّب توسيع نطاق السعر أو اختيار جميع الأحياء في كربلاء، أو سجّل طلبك وسننبهك فور توفر عقار مناسب."
          action={
            <Link href="/request-property">
              <Button variant="primary" size="sm">
                اطلب عقاراً الآن
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {result.data.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PropertiesPage(props: PageProps<"/properties">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-14">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">
          عقارات كربلاء المقدسة
        </h1>
        <p className="text-sm text-ink-secondary">
          ابحث حسب الحي ونوع العقار والسعر والمساحة والمواصفات.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-5">
            <div className="h-44 animate-pulse rounded-3xl bg-surface-muted" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
              <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
              <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
            </div>
          </div>
        }
      >
        <PropertiesResults searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
