"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import {
  KARBALA_DISTRICTS,
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

interface InitialFilterValues {
  purpose?: string;
  propertyType?: string;
  district?: string;
  minPrice?: string;
  maxPrice?: string;
  minArea?: string;
  bedrooms?: string;
  sort?: string;
}

export function PropertyFilters({
  initial = {},
  compact = false,
}: {
  initial?: InitialFilterValues;
  compact?: boolean;
}) {
  const router = useRouter();
  const [purpose, setPurpose] = useState(initial.purpose ?? "");
  const [propertyType, setPropertyType] = useState(initial.propertyType ?? "");
  const [district, setDistrict] = useState(initial.district ?? "");
  const [minPrice, setMinPrice] = useState(initial.minPrice ?? "");
  const [maxPrice, setMaxPrice] = useState(initial.maxPrice ?? "");
  const [minArea, setMinArea] = useState(initial.minArea ?? "");
  const [bedrooms, setBedrooms] = useState(initial.bedrooms ?? "");
  const [sort, setSort] = useState(initial.sort ?? "newest");
  const [showAdvancedInCompact, setShowAdvancedInCompact] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (purpose) params.set("purpose", purpose);
    if (propertyType) params.set("type", propertyType);
    if (district) params.set("district", district);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (minArea) params.set("minArea", minArea);
    if (bedrooms) params.set("bedrooms", bedrooms);
    if (sort && sort !== "newest") params.set("sort", sort);

    const qs = params.toString();
    router.push(qs ? `/properties?${qs}` : "/properties");
  }

  function handleReset() {
    setPurpose("");
    setPropertyType("");
    setDistrict("");
    setMinPrice("");
    setMaxPrice("");
    setMinArea("");
    setBedrooms("");
    setSort("newest");
    router.push("/properties");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="ios-card rounded-3xl p-4 sm:p-5 space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            الغرض
          </label>
          <Select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
            <option value="">الكل (بيع وإيجار)</option>
            {Object.entries(PROPERTY_PURPOSE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            نوع العقار
          </label>
          <Select
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value)}
          >
            <option value="">جميع الأنواع</option>
            {Object.entries(PROPERTY_TYPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            المنطقة في كربلاء
          </label>
          <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">جميع أحياء كربلاء</option>
            {KARBALA_DISTRICTS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>

        {!compact ? (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
              الترتيب
            </label>
            <Select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="newest">الأحدث</option>
              <option value="most_viewed">الأكثر مشاهدة</option>
              <option value="price_asc">السعر: الأقل أولاً</option>
              <option value="price_desc">السعر: الأعلى أولاً</option>
            </Select>
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <Button type="submit" variant="primary" className="flex-1">
              <Search className="h-4 w-4" />
              <span>بحث</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowAdvancedInCompact((v) => !v)}
              aria-expanded={showAdvancedInCompact}
              className="shrink-0 px-3"
              title="خيارات السعر والمساحة"
            >
              <SlidersHorizontal className="h-4 w-4 text-gold" />
              {showAdvancedInCompact ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        )}
      </div>

      {!compact || showAdvancedInCompact ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                أقل سعر (د.ع)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="مثال: 50000000"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                أعلى سعر (د.ع)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="مثال: 350000000"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                أقل مساحة (م²)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="مثال: 150"
                value={minArea}
                onChange={(e) => setMinArea(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                أقل عدد غرف نوم
              </label>
              <Input
                type="number"
                min={0}
                placeholder="مثال: 3"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
              />
            </div>
          </div>

          {!compact ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <SlidersHorizontal className="h-3.5 w-3.5 text-gold" />
                <span>تُعرض العقارات المعتمدة والمنشورة بعد المراجعة الإدارية فقط.</span>
              </div>

              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>إعادة ضبط</span>
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  <Search className="h-4 w-4" />
                  <span>تطبيق البحث</span>
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </form>
  );
}
