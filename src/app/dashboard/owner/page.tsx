"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import {
  Building2,
  Camera,
  CheckCircle2,
  Loader2,
  PlusCircle,
  ShieldCheck,
} from "lucide-react";
import {
  KARBALA_DISTRICTS,
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { DEFAULT_AD_PACKAGES } from "@/lib/constants/packages";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { formatAreaSqm, formatPriceIqd } from "@/lib/utils";
import type {
  PackageCode,
  PropertyListing,
  PropertyPurpose,
  PropertyType,
  UserProfile,
} from "@/types/domain";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/dashboard/role-gate";
import {
  CloudinaryUploadField,
  type UploadedCloudinaryAsset,
} from "@/components/ui/cloudinary-upload-field";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";
import { AvailabilityPill, ModerationPill } from "@/components/ui/status-pill";

function OwnerDashboardContent({ profile }: { profile: UserProfile }) {
  const [listings, setListings] = useState<PropertyListing[]>([]);
  const [showDraftForm, setShowDraftForm] = useState(false);

  // Starter draft creation form
  const [title, setTitle] = useState("");
  const [purpose, setPurpose] = useState<PropertyPurpose>("sale");
  const [propertyType, setPropertyType] = useState<PropertyType>("house");
  const [district, setDistrict] = useState<string>(KARBALA_DISTRICTS[0]);
  const [priceIqd, setPriceIqd] = useState("");
  const [areaSqm, setAreaSqm] = useState("");
  const [packageCode, setPackageCode] = useState<PackageCode>("basic_listing");
  const [description, setDescription] = useState("");
  const [coverAsset, setCoverAsset] = useState<UploadedCloudinaryAsset | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;

    const q = query(
      collection(db, COLLECTIONS.PROPERTIES),
      where("ownerUid", "==", profile.uid),
      orderBy("createdAt", "desc")
    );

    const unsub = onSnapshot(
      q,
      (snap) =>
        setListings(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PropertyListing)
        ),
      () => {}
    );
    return () => unsub();
  }, [profile.uid]);

  async function handleSaveDraft(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const db = getFirebaseDb();
    if (!db) {
      setError("قاعدة بيانات Firestore غير مهيأة بعد.");
      return;
    }

    const selectedPkg =
      DEFAULT_AD_PACKAGES.find((p) => p.code === packageCode) ??
      DEFAULT_AD_PACKAGES[0];

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      await addDoc(collection(db, COLLECTIONS.PROPERTIES), {
        title: title.trim(),
        description: description.trim(),
        purpose,
        propertyType,
        district,
        addressDetails: "",
        location: { lat: null, lng: null },
        priceIqd: Number(priceIqd) || 0,
        currency: "IQD",
        areaSqm: Number(areaSqm) || 0,
        bedrooms: null,
        bathrooms: null,
        livingRooms: null,
        floors: null,
        frontageMeters: null,
        deedType: "",
        features: [],
        ownerUid: profile.uid,
        ownerRole: profile.role === "office" ? "office" : "owner",
        officeId: profile.officeId ?? null,
        officeName: null,
        managedByAdmin: profile.role === "owner",
        packageCode: selectedPkg.code,
        packageFeeIqd: selectedPkg.priceIqd,
        paymentStatus: "unpaid",
        moderationStatus: "draft",
        moderationNotes: null,
        availabilityStatus: "available",
        isFeatured: false,
        viewsCount: 0,
        favoritesCount: 0,
        coverImageUrl: coverAsset?.secureUrl ?? null,
        lastAvailabilityConfirmedAt: null,
        nextAvailabilityReminderAt: null,
        publishedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      setFeedback(
        "تم حفظ مسودة العقار في Firestore بنجاح. سيكتمل معالج الخطوات والنشر في المرحلة الثانية."
      );
      setTitle("");
      setPriceIqd("");
      setAreaSqm("");
      setDescription("");
      setCoverAsset(null);
      setShowDraftForm(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر حفظ المسودة في قاعدة البيانات."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardShell
      title={`لوحة صاحب العقار — ${profile.displayName}`}
      subtitle="انشر عقاراتك وتابع حالة المراجعة، بينما تتولى إدارة مُلك التواصل مع الزبائن وتنسيق المعاينات والصفقات."
      actions={
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setShowDraftForm((v) => !v)}
        >
          <PlusCircle className="h-4 w-4" />
          <span>{showDraftForm ? "إغلاق المسودة" : "حفظ مسودة عقار"}</span>
        </Button>
      }
    >
      <Card className="border-gold/25 bg-gold-soft/40">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-ink">
              آلية العمل لحسابات أصحاب العقارات
            </h2>
            <p className="text-xs leading-relaxed text-ink-secondary">
              جميع استفسارات الزبائن ومواعيد المعاينات وإجراءات الصفقات الخاصة
              بعقاراتك تُدار مباشرة عبر فريق إدارة مُلك لضمان الجدية والخصوصية.
            </p>
          </div>
        </div>
      </Card>

      {feedback ? (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {showDraftForm ? (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">
              مسودة إعلان عقاري جديد
            </h2>
            <Badge tone="neutral">مسودة آمنة</Badge>
          </div>

          <form onSubmit={handleSaveDraft} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  عنوان الإعلان
                </label>
                <Input
                  required
                  placeholder="مثال: دار سكنية حديثة البناء في حي الحسين"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  الغرض
                </label>
                <Select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as PropertyPurpose)}
                >
                  {Object.entries(PROPERTY_PURPOSE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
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
                  onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                >
                  {Object.entries(PROPERTY_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  المنطقة في كربلاء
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
                  الباقة المبدئية
                </label>
                <Select
                  value={packageCode}
                  onChange={(e) => setPackageCode(e.target.value as PackageCode)}
                >
                  {DEFAULT_AD_PACKAGES.map((pkg) => (
                    <option key={pkg.code} value={pkg.code}>
                      {pkg.nameAr} — {formatPriceIqd(pkg.priceIqd)}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  السعر (د.ع)
                </label>
                <Input
                  type="number"
                  required
                  min={0}
                  placeholder="250000000"
                  value={priceIqd}
                  onChange={(e) => setPriceIqd(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  المساحة (م²)
                </label>
                <Input
                  type="number"
                  required
                  min={1}
                  placeholder="200"
                  value={areaSqm}
                  onChange={(e) => setAreaSqm(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                الوصف
              </label>
              <Textarea
                required
                placeholder="تفاصيل العقار والمواصفات والخدمات القريبة..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <CloudinaryUploadField
              purpose="property"
              label="صورة الغلاف (رفع موقّع إلى Cloudinary)"
              onUploaded={(asset) => setCoverAsset(asset)}
            />

            {error ? (
              <p className="rounded-2xl bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </p>
            ) : null}

            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span>حفظ كمسودة</span>
              )}
            </Button>
          </form>
        </Card>
      ) : null}

      {/* Owner Listings */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-ink">إعلاناتي العقارية</h2>
        {listings.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="لا توجد إعلانات أو مسودات مسجلة بعد"
            description="يمكنك بدء حفظ مسودة عقار الآن. سيتوفر معالج الإضافة متعدد الخطوات الكامل وحجز التصوير في المرحلة الثانية."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {listings.map((item) => (
              <Card key={item.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ModerationPill status={item.moderationStatus} />
                  <AvailabilityPill status={item.availabilityStatus} />
                </div>
                <h3 className="text-base font-bold text-ink">{item.title}</h3>
                <div className="flex flex-wrap items-center justify-between text-xs text-ink-secondary">
                  <span>
                    {item.district} · {formatAreaSqm(item.areaSqm)}
                  </span>
                  <span className="font-bold text-navy dark:text-gold tabular-nums">
                    {formatPriceIqd(item.priceIqd)}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Phase 2 Structural Placeholders */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2">
          <div className="flex items-center gap-2 text-ink">
            <Camera className="h-4 w-4 text-gold" />
            <h3 className="text-sm font-bold">حجز التصوير الاحترافي</h3>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            سيُتاح نموذج حجز موعد المصور وربطه بباقة الـ 25,000 د.ع مباشرة من
            هنا في المرحلة الثانية.
          </p>
        </Card>

        <Card className="space-y-2">
          <h3 className="text-sm font-bold text-ink">تأكيد توفر العقار الدوري</h3>
          <p className="text-xs leading-relaxed text-ink-secondary">
            تبقى إعلاناتك فعالة حتى إتمام البيع أو الإيجار مع تذكير دوري لتأكيد
            التوفر وتحديث الحالة.
          </p>
        </Card>
      </div>

      <FcmPermissionCard />
    </DashboardShell>
  );
}

export default function OwnerDashboardPage() {
  return (
    <RoleGate allowedRoles={["owner", "super_admin"]}>
      {(profile) => <OwnerDashboardContent profile={profile} />}
    </RoleGate>
  );
}
