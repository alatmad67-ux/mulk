"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import {
  KARBALA_DISTRICTS,
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

interface InitialFilterValues {
  q?: string;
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
  const [q, setQ] = useState(initial.q ?? "");
  const [purpose, setPurpose] = useState(initial.purpose ?? "");
  const [propertyType, setPropertyType] = useState(initial.propertyType ?? "");
  const [district, setDistrict] = useState(initial.district ?? "");
  const [minPrice, setMinPrice] = useState(initial.minPrice ?? "");
  const [maxPrice, setMaxPrice] = useState(initial.maxPrice ?? "");
  const [minArea, setMinArea] = useState(initial.minArea ?? "");
  const [bedrooms, setBedrooms] = useState(initial.bedrooms ?? "");
  const [sort, setSort] = useState(initial.sort ?? "newest");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeFiltersCount = [
    purpose,
    propertyType,
    district,
    minPrice,
    maxPrice,
    minArea,
    bedrooms,
    sort && sort !== "newest" ? sort : "",
  ].filter(Boolean).length;

  function pushSearch() {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (purpose) params.set("purpose", purpose);
    if (propertyType) params.set("type", propertyType);
    if (district) params.set("district", district);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (minArea) params.set("minArea", minArea);
    if (bedrooms) params.set("bedrooms", bedrooms);
    if (sort && sort !== "newest") params.set("sort", sort);

    const qs = params.toString();
    setDrawerOpen(false);
    router.push(qs ? `/properties?${qs}` : "/properties");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    pushSearch();
  }

  function handleReset() {
    setQ("");
    setPurpose("");
    setPropertyType("");
    setDistrict("");
    setMinPrice("");
    setMaxPrice("");
    setMinArea("");
    setBedrooms("");
    setSort("newest");
    setDrawerOpen(false);
    if (!compact) {
      router.push("/properties");
    }
  }

  if (compact) {
    return (
      <>
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5 shadow-sm"
        >
          <button
            type="submit"
            aria-label="بحث"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-ink-secondary hover:text-gold transition-colors cursor-pointer"
          >
            <Search className="h-4 w-4" />
          </button>

          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث عن عقار، منطقة، رقم إعلان..."
            className="h-10 min-w-0 flex-1 bg-transparent px-1 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="فتح الفلاتر التفصيلية"
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold text-[#070E19] shadow-xs hover:opacity-95 transition-opacity cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeFiltersCount > 0 ? (
              <span className="absolute -top-1 -left-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-navy px-1 text-[10px] font-bold text-gold tabular-nums">
                {activeFiltersCount}
              </span>
            ) : null}
          </button>
        </form>

        {/* Touch-friendly RTL Filter Drawer */}
        {drawerOpen ? (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
          >
            <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-line bg-surface p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-gold" />
                  <h3 className="text-base font-bold text-ink">تصفية العقارات</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="إغلاق الفلاتر"
                  className="rounded-xl p-1.5 text-ink-muted hover:bg-surface-muted cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      الغرض
                    </label>
                    <Select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                      <option value="">الكل (بيع وإيجار)</option>
                      {Object.entries(PROPERTY_PURPOSE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      نوع العقار
                    </label>
                    <Select
                      value={propertyType}
                      onChange={(e) => setPropertyType(e.target.value)}
                    >
                      <option value="">جميع الأنواع</option>
                      {Object.entries(PROPERTY_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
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

                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      الترتيب
                    </label>
                    <Select value={sort} onChange={(e) => setSort(e.target.value)}>
                      <option value="newest">الأحدث</option>
                      <option value="most_viewed">الأكثر مشاهدة</option>
                      <option value="price_asc">السعر: الأقل أولاً</option>
                      <option value="price_desc">السعر: الأعلى أولاً</option>
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      أقل سعر (د.ع)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      dir="ltr"
                      placeholder="50000000"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      أعلى سعر (د.ع)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      dir="ltr"
                      placeholder="350000000"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      أقل مساحة (م²)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      dir="ltr"
                      placeholder="150"
                      value={minArea}
                      onChange={(e) => setMinArea(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      أقل عدد غرف نوم
                    </label>
                    <Input
                      type="number"
                      min={0}
                      dir="ltr"
                      placeholder="3"
                      value={bedrooms}
                      onChange={(e) => setBedrooms(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                  <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>مسح الكل</span>
                  </Button>
                  <Button type="submit" variant="primary" className="flex-1 sm:flex-none">
                    <Search className="h-4 w-4" />
                    <span>تطبيق الفلاتر</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="ios-card rounded-3xl p-4 sm:p-5 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            كلمة البحث أو رقم الإعلان
          </label>
          <Input
            type="search"
            placeholder="عنوان، منطقة، #MLK-..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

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
      </div>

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
    </form>
  );
}
