"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  Loader2,
  Save,
  Send,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import {
  KARBALA_DEED_TYPES,
  KARBALA_DISTRICTS,
  KARBALA_PROPERTY_FEATURES,
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { DEFAULT_AD_PACKAGES } from "@/lib/constants/packages";
import { getDashboardPathForRole } from "@/lib/auth/roles";
import { toSafeArabicError } from "@/lib/errors";
import { cn, formatPriceIqd } from "@/lib/utils";
import type {
  PackageCode,
  PropertyListing,
  PropertyPurpose,
  PropertyType,
  UserProfile,
} from "@/types/domain";
import {
  CloudinaryUploadField,
  type UploadedCloudinaryAsset,
} from "@/components/ui/cloudinary-upload-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

interface PropertyWizardProps {
  profile: UserProfile;
  initialProperty?: PropertyListing;
  initialImages?: UploadedCloudinaryAsset[];
}

const STEPS = [
  "الأساسيات",
  "الموقع",
  "المواصفات",
  "الصور والوصف",
  "الباقة والنشر",
];

type WizardDraftSnapshot = Partial<{
  step: number;
  purpose: PropertyPurpose;
  propertyType: PropertyType;
  title: string;
  deedType: string;
  district: string;
  addressDetails: string;
  lat: string;
  lng: string;
  priceIqd: string;
  areaSqm: string;
  bedrooms: string;
  bathrooms: string;
  floors: string;
  frontageMeters: string;
  features: string[];
  description: string;
  images: UploadedCloudinaryAsset[];
  packageCode: PackageCode;
}>;

function readSavedDraft(key: string | null): WizardDraftSnapshot {
  if (!key || typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as WizardDraftSnapshot) : {};
  } catch {
    return {};
  }
}

export function PropertyWizard({
  profile,
  initialProperty,
  initialImages = [],
}: PropertyWizardProps) {
  const router = useRouter();
  const isEditing = Boolean(initialProperty);
  const isAdmin = profile.role === "super_admin";
  const draftStorageKey = !isEditing
    ? `mulk_wizard_draft_${profile.uid}`
    : null;
  const [initialDraft] = useState<WizardDraftSnapshot>(() =>
    readSavedDraft(draftStorageKey)
  );

  const [step, setStep] = useState<number>(
    typeof initialDraft.step === "number" ? initialDraft.step : 0
  );
  const [purpose, setPurpose] = useState<PropertyPurpose>(
    initialProperty?.purpose ?? initialDraft.purpose ?? "sale"
  );
  const [propertyType, setPropertyType] = useState<PropertyType>(
    initialProperty?.propertyType ?? initialDraft.propertyType ?? "house"
  );
  const [title, setTitle] = useState(
    initialProperty?.title ?? initialDraft.title ?? ""
  );
  const [deedType, setDeedType] = useState(
    initialProperty?.deedType ?? initialDraft.deedType ?? KARBALA_DEED_TYPES[0]
  );

  const [district, setDistrict] = useState<string>(
    initialProperty?.district ?? initialDraft.district ?? KARBALA_DISTRICTS[0]
  );
  const [addressDetails, setAddressDetails] = useState(
    initialProperty?.addressDetails ?? initialDraft.addressDetails ?? ""
  );
  const [lat, setLat] = useState(
    initialProperty?.location?.lat
      ? String(initialProperty.location.lat)
      : initialDraft.lat ?? ""
  );
  const [lng, setLng] = useState(
    initialProperty?.location?.lng
      ? String(initialProperty.location.lng)
      : initialDraft.lng ?? ""
  );

  const [priceIqd, setPriceIqd] = useState(
    initialProperty ? String(initialProperty.priceIqd) : initialDraft.priceIqd ?? ""
  );
  const [isNegotiable, setIsNegotiable] = useState(
    Boolean(initialProperty?.isNegotiable)
  );
  const [areaSqm, setAreaSqm] = useState(
    initialProperty ? String(initialProperty.areaSqm) : initialDraft.areaSqm ?? ""
  );
  const [bedrooms, setBedrooms] = useState(
    initialProperty?.bedrooms !== null && initialProperty?.bedrooms !== undefined
      ? String(initialProperty.bedrooms)
      : initialDraft.bedrooms ?? ""
  );
  const [bathrooms, setBathrooms] = useState(
    initialProperty?.bathrooms !== null && initialProperty?.bathrooms !== undefined
      ? String(initialProperty.bathrooms)
      : initialDraft.bathrooms ?? ""
  );
  const [floors, setFloors] = useState(
    initialProperty?.floors !== null && initialProperty?.floors !== undefined
      ? String(initialProperty.floors)
      : initialDraft.floors ?? ""
  );
  const [frontageMeters, setFrontageMeters] = useState(
    initialProperty?.frontageMeters !== null &&
      initialProperty?.frontageMeters !== undefined
      ? String(initialProperty.frontageMeters)
      : initialDraft.frontageMeters ?? ""
  );
  const [features, setFeatures] = useState<string[]>(
    initialProperty?.features ?? initialDraft.features ?? []
  );

  const [description, setDescription] = useState(
    initialProperty?.description ?? initialDraft.description ?? ""
  );
  const [images, setImages] = useState<UploadedCloudinaryAsset[]>(
    initialImages.length > 0 ? initialImages : initialDraft.images ?? []
  );

  const [packageCode, setPackageCode] = useState<PackageCode>(
    initialProperty?.packageCode ?? initialDraft.packageCode ?? "basic_listing"
  );
  const [isFeatured, setIsFeatured] = useState<boolean>(
    initialProperty?.isFeatured ?? false
  );

  const [submitting, setSubmitting] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!draftStorageKey || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          step,
          purpose,
          propertyType,
          title,
          deedType,
          district,
          addressDetails,
          lat,
          lng,
          priceIqd,
          areaSqm,
          bedrooms,
          bathrooms,
          floors,
          frontageMeters,
          features,
          description,
          images,
          packageCode,
        })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [
    draftStorageKey,
    step,
    purpose,
    propertyType,
    title,
    deedType,
    district,
    addressDetails,
    lat,
    lng,
    priceIqd,
    areaSqm,
    bedrooms,
    bathrooms,
    floors,
    frontageMeters,
    features,
    description,
    images,
    packageCode,
  ]);

  function setCoverImage(index: number) {
    setImages((prev) => {
      if (index <= 0 || index >= prev.length) return prev;
      const picked = prev[index];
      return [picked, ...prev.filter((_, i) => i !== index)];
    });
  }

  function moveImage(index: number, delta: -1 | 1) {
    setImages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }

  const showResidentialRooms =
    propertyType === "house" ||
    propertyType === "apartment" ||
    propertyType === "villa";
  const showFloors = propertyType !== "land";

  function toggleFeature(feat: string) {
    setFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  }

  function handleDetectLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("المتصفح لا يدعم تحديد الموقع الجغرافي.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setLocating(false);
      },
      () => {
        setError("تعذر الحصول على الموقع؛ يمكنك المتابعة بدون إحداثيات.");
        setLocating(false);
      },
      { timeout: 10000 }
    );
  }

  async function submitProperty(action: "draft" | "submit" | "publish_direct") {
    setError(null);
    if (uploadingImages) {
      setError("يرجى انتظار اكتمال رفع الصور قبل الحفظ أو النشر.");
      return;
    }
    if (title.trim().length < 4) {
      setError("يرجى إدخال عنوان واضح للعقار (4 أحرف على الأقل).");
      setStep(0);
      return;
    }
    if (!Number(priceIqd) || !Number(areaSqm)) {
      setError("يرجى إدخال السعر والمساحة بشكل صحيح.");
      setStep(2);
      return;
    }
    if (action !== "draft" && images.length === 0) {
      setError(
        "يرجى رفع صورة واحدة على الأقل قبل إرسال الإعلان للمراجعة أو النشر. يمكنك حفظه كمسودة بدون صور."
      );
      setStep(3);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        purpose,
        propertyType,
        district,
        addressDetails: addressDetails.trim(),
        lat: lat ? Number(lat) : null,
        lng: lng ? Number(lng) : null,
        priceIqd: Number(priceIqd),
        isNegotiable,
        areaSqm: Number(areaSqm),
        bedrooms: showResidentialRooms && bedrooms ? Number(bedrooms) : null,
        bathrooms: showResidentialRooms && bathrooms ? Number(bathrooms) : null,
        floors: showFloors && floors ? Number(floors) : null,
        frontageMeters: frontageMeters ? Number(frontageMeters) : null,
        deedType,
        features,
        packageCode,
        isFeatured: isAdmin ? isFeatured : false,
        submitAction: action,
        images,
      };

      const res = await fetch(
        isEditing ? `/api/properties/${initialProperty!.id}` : "/api/properties",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const json = (await res.json()) as {
        ok?: boolean;
        id?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "تعذر حفظ بيانات العقار.");
      }

      if (draftStorageKey && typeof window !== "undefined") {
        window.sessionStorage.removeItem(draftStorageKey);
      }

      if (action === "publish_direct" && json.id) {
        router.push(`/properties/${json.id}`);
      } else {
        router.push(getDashboardPathForRole(profile.role));
      }
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر حفظ بيانات العقار، يرجى المحاولة مجدداً."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {STEPS.map((label, idx) => {
          const active = idx === step;
          const completed = idx < step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer",
                active
                  ? "border-gold bg-gold-soft text-ink"
                  : completed
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-line bg-surface text-ink-muted"
              )}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-muted text-[11px] font-bold">
                {idx + 1}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <Card className="space-y-5">
        {step === 0 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-ink">1. البيانات الأساسية</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  نوع العرض
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["sale", "rent"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPurpose(p)}
                      className={cn(
                        "rounded-2xl border py-2.5 text-sm font-semibold transition-all cursor-pointer",
                        purpose === p
                          ? "border-gold bg-gold-soft text-ink"
                          : "border-line bg-surface text-ink-secondary"
                      )}
                    >
                      {PROPERTY_PURPOSE_LABELS[p]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  نوع العقار
                </label>
                <Select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                >
                  {Object.entries(PROPERTY_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                عنوان الإعلان *
              </label>
              <Input
                required
                placeholder="مثال: دار سكنية حديثة في حي الحسين 200 م²"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                نوع السند / الطابو
              </label>
              <Select
                value={deedType}
                onChange={(e) => setDeedType(e.target.value)}
              >
                {KARBALA_DEED_TYPES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-ink">2. الموقع في كربلاء المقدسة</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  المنطقة / الحي *
                </label>
                <Select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                >
                  {KARBALA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  أقرب نقطة دالة / العنوان التفصيلي
                </label>
                <Input
                  placeholder="قرب تقاطع... / شارع..."
                  value={addressDetails}
                  onChange={(e) => setAddressDetails(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-line bg-surface-muted/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  الإحداثيات الجغرافية (اختياري)
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={locating}
                  onClick={handleDetectLocation}
                >
                  {locating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="h-3.5 w-3.5 text-gold" />
                  )}
                  <span>تحديد موقعي الحالي</span>
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  dir="ltr"
                  placeholder="خط العرض (Lat)"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                />
                <Input
                  dir="ltr"
                  placeholder="خط الطول (Lng)"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                />
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-ink">3. السعر والمساحة والمواصفات</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  السعر بالدينار العراقي (IQD) *
                </label>
                <Input
                  type="number"
                  min={0}
                  dir="ltr"
                  placeholder="250000000"
                  value={priceIqd}
                  onChange={(e) => setPriceIqd(e.target.value)}
                />
                <label className="mt-2 inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isNegotiable}
                    onChange={(e) => setIsNegotiable(e.target.checked)}
                    className="h-4 w-4 rounded border-line accent-gold"
                  />
                  <span>السعر قابل للتفاوض</span>
                </label>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  المساحة (م²) *
                </label>
                <Input
                  type="number"
                  min={1}
                  dir="ltr"
                  placeholder="200"
                  value={areaSqm}
                  onChange={(e) => setAreaSqm(e.target.value)}
                />
              </div>

              {showResidentialRooms ? (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                      غرف النوم
                    </label>
                    <Input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={bedrooms}
                      onChange={(e) => setBedrooms(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                      الحمامات
                    </label>
                    <Input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={bathrooms}
                      onChange={(e) => setBathrooms(e.target.value)}
                    />
                  </div>
                </>
              ) : null}

              {showFloors ? (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                    عدد الطوابق
                  </label>
                  <Input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={floors}
                    onChange={(e) => setFloors(e.target.value)}
                  />
                </div>
              ) : null}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  الواجهة (متر)
                </label>
                <Input
                  type="number"
                  min={0}
                  dir="ltr"
                  value={frontageMeters}
                  onChange={(e) => setFrontageMeters(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-ink-secondary">
                المزايا الإضافية
              </label>
              <div className="flex flex-wrap gap-2">
                {KARBALA_PROPERTY_FEATURES.map((feat) => {
                  const selected = features.includes(feat);
                  return (
                    <button
                      key={feat}
                      type="button"
                      onClick={() => toggleFeature(feat)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                        selected
                          ? "border-gold bg-gold-soft text-ink"
                          : "border-line bg-surface text-ink-secondary hover:border-line-strong"
                      )}
                    >
                      {feat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-ink">4. الصور والوصف</h2>
            <CloudinaryUploadField
              purpose="property"
              multiple
              maxFiles={15}
              existingCount={images.length}
              onUploadingChange={setUploadingImages}
              label="رفع صور العقار (يمكن اختيار عدة صور معاً)"
              onUploaded={(asset) =>
                setImages((prev) =>
                  prev.some((i) => i.publicId === asset.publicId)
                    ? prev
                    : [...prev, asset]
                )
              }
            />

            {images.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((img, idx) => (
                  <div
                    key={img.publicId || img.secureUrl}
                    className={cn(
                      "relative overflow-hidden rounded-2xl border bg-surface-muted",
                      idx === 0 ? "border-gold ring-1 ring-gold/40" : "border-line"
                    )}
                  >
                    <div className="relative aspect-[4/3]">
                      <Image
                        src={img.secureUrl}
                        alt={`صورة ${idx + 1}`}
                        fill
                        className="object-cover"
                      />
                      {idx === 0 ? (
                        <span className="absolute top-2 right-2 rounded-full bg-navy/85 px-2 py-0.5 text-[10px] font-bold text-gold">
                          الغلاف الرئيسي
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[11px]">
                      <div className="flex items-center gap-1">
                        {idx !== 0 ? (
                          <button
                            type="button"
                            onClick={() => setCoverImage(idx)}
                            className="inline-flex items-center gap-0.5 rounded-lg bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-gold hover:bg-gold-soft cursor-pointer"
                            title="تعيين كغلاف"
                          >
                            <Star className="h-3 w-3" />
                            <span>غلاف</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveImage(idx, -1)}
                          className="rounded p-0.5 text-ink-secondary disabled:opacity-30 cursor-pointer"
                          title="تحريك لليمين"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => moveImage(idx, 1)}
                          className="rounded p-0.5 text-ink-secondary disabled:opacity-30 cursor-pointer"
                          title="تحريك لليسار"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-rose-600 hover:text-rose-700 cursor-pointer"
                        aria-label="حذف الصورة"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                لم تُرفع صور بعد — يمكنك المتابعة للخطوة التالية وحفظ العقار كمسودة، أما النشر فيتطلب صورة واحدة على الأقل.
              </p>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                الوصف التفصيلي للعقار
              </label>
              <Textarea
                placeholder="اذكر تفاصيل البناء، الواجهة، الخدمات القريبة، وشروط البيع أو الإيجار..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-ink">5. الباقة والمراجعة النهائية</h2>

            {!isAdmin ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {DEFAULT_AD_PACKAGES.map((pkg) => {
                  const active = packageCode === pkg.code;
                  return (
                    <button
                      key={pkg.code}
                      type="button"
                      onClick={() => setPackageCode(pkg.code)}
                      className={cn(
                        "rounded-2xl border p-4 text-right transition-all cursor-pointer space-y-1.5",
                        active
                          ? "border-gold bg-gold-soft/60 ring-1 ring-gold/40"
                          : "border-line bg-surface"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-ink">
                          {pkg.nameAr}
                        </span>
                        <span className="text-sm font-bold text-gold tabular-nums">
                          {formatPriceIqd(pkg.priceIqd)}
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary">
                        {pkg.descriptionAr}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-gold/30 bg-gold-soft/40 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Sparkles className="h-4 w-4 text-gold" />
                  <span>صلاحيات المدير العام</span>
                </div>
                <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 accent-gold"
                  />
                  <span>تمييز العقار في قسم «العقارات المميزة»</span>
                </label>
              </div>
            )}

            <div className="rounded-2xl border border-line bg-surface-muted/50 p-4 text-xs space-y-1.5">
              <p className="font-bold text-ink">{title || "بدون عنوان"}</p>
              <p className="text-ink-secondary">
                {PROPERTY_PURPOSE_LABELS[purpose]} · {PROPERTY_TYPE_LABELS[propertyType]} ·{" "}
                {district} · {areaSqm || 0} م²
              </p>
              <p className="font-semibold text-gold tabular-nums">
                {priceIqd ? formatPriceIqd(Number(priceIqd)) : "—"}
              </p>
              <p className="text-ink-muted">عدد الصور المرفوعة: {images.length}</p>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Navigation & Submit */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex items-center gap-2">
            {step > 0 ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ArrowRight className="h-4 w-4" />
                <span>السابق</span>
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {step < STEPS.length - 1 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              >
                <span>التالي</span>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={submitting}
                  onClick={() => void submitProperty("draft")}
                >
                  <Save className="h-4 w-4" />
                  <span>حفظ كمسودة</span>
                </Button>
                {isAdmin ? (
                  <Button
                    type="button"
                    variant="gold"
                    size="sm"
                    disabled={submitting}
                    onClick={() => void submitProperty("publish_direct")}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    <span>نشر مباشر</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={submitting}
                    onClick={() => void submitProperty("submit")}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>إرسال للمراجعة والنشر</span>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
