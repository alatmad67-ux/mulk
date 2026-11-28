"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { formatPriceIqd } from "@/lib/utils";
import type {
  PropertyListing,
  RealEstateOffice,
  UserProfile,
} from "@/types/domain";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/dashboard/role-gate";
import { CloudinaryUploadField } from "@/components/ui/cloudinary-upload-field";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { ModerationPill, OfficeStatusPill } from "@/components/ui/status-pill";

function OfficeDashboardContent({ profile }: { profile: UserProfile }) {
  const [office, setOffice] = useState<RealEstateOffice | null>(null);
  const [listings, setListings] = useState<PropertyListing[]>([]);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db || !profile.officeId) return;

    const unsubOffice = onSnapshot(
      doc(db, COLLECTIONS.OFFICES, profile.officeId),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() } as RealEstateOffice;
          setOffice(data);
          setPhone(data.phone ?? "");
          setAddress(data.address ?? "");
          setBio(data.bio ?? "");
        }
      },
      () => {}
    );

    const unsubListings = onSnapshot(
      query(
        collection(db, COLLECTIONS.PROPERTIES),
        where("officeId", "==", profile.officeId),
        orderBy("createdAt", "desc")
      ),
      (snap) =>
        setListings(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PropertyListing)
        ),
      () => {}
    );

    return () => {
      unsubOffice();
      unsubListings();
    };
  }, [profile.officeId]);

  async function handleSaveOfficeInfo(e: FormEvent) {
    e.preventDefault();
    if (!office) return;
    const db = getFirebaseDb();
    if (!db) return;

    setSaving(true);
    setSavedNotice(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.OFFICES, office.id), {
        phone: phone.trim(),
        address: address.trim(),
        bio: bio.trim(),
        updatedAt: new Date().toISOString(),
      });
      setSavedNotice("تم تحديث البيانات الوصفية للمكتب بنجاح.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUploaded(secureUrl: string) {
    if (!office) return;
    const db = getFirebaseDb();
    if (!db) return;
    await updateDoc(doc(db, COLLECTIONS.OFFICES, office.id), {
      logoUrl: secureUrl,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice("تم تحديث شعار المكتب عبر Cloudinary.");
  }

  return (
    <DashboardShell
      title={office ? `لوحة مكتب: ${office.name}` : "لوحة المكتب العقاري"}
      subtitle="إدارة ملف المكتب العام، عقارات المكتب، المعاينات، المحادثات، واتفاقيات العمولات."
      actions={
        office?.status === "active" ? (
          <Link href={`/offices/${office.slug}`}>
            <Button variant="secondary" size="sm">
              <ExternalLink className="h-4 w-4" />
              <span>الصفحة العامة للمكتب</span>
            </Button>
          </Link>
        ) : null
      }
    >
      {/* Status & KPI Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="space-y-2">
          <span className="text-xs font-medium text-ink-secondary">
            حالة اعتماد المكتب
          </span>
          <div>
            {office ? (
              <OfficeStatusPill status={office.status} />
            ) : (
              <Badge tone="neutral">غير محمل</Badge>
            )}
          </div>
        </Card>

        <Card className="space-y-1">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-medium">عقارات المكتب</span>
            <Building2 className="h-4 w-4 text-gold" />
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {listings.length}
          </p>
        </Card>

        <Card className="space-y-1">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-medium">المعاينات الواردة</span>
            <CalendarClock className="h-4 w-4 text-gold" />
          </div>
          <p className="text-sm font-semibold text-ink-secondary pt-1">
            جاهز للمرحلة الثانية
          </p>
        </Card>

        <Card className="space-y-1">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-medium">محادثات الزبائن</span>
            <MessageSquare className="h-4 w-4 text-gold" />
          </div>
          <p className="text-sm font-semibold text-ink-secondary pt-1">
            جاهز للمرحلة الثانية
          </p>
        </Card>
      </div>

      {/* Office Profile Settings */}
      {office ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2 space-y-4">
            <h2 className="text-base font-bold text-ink">
              البيانات التعريفية للمكتب (تحديث آمن)
            </h2>

            <form onSubmit={handleSaveOfficeInfo} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                    رقم الهاتف
                  </label>
                  <Input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                    العنوان في {office.district}
                  </label>
                  <Input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  نبذة عن المكتب
                </label>
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>

              <CloudinaryUploadField
                purpose="office_logo"
                label="شعار المكتب العقاري"
                onUploaded={(asset) => handleLogoUploaded(asset.secureUrl)}
              />

              {savedNotice ? (
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{savedNotice}</span>
                </p>
              ) : null}

              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>حفظ بيانات المكتب</span>
                )}
              </Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-gold" />
              <h2 className="text-base font-bold text-ink">
                اتفاقية العمولات الخاصة
              </h2>
            </div>
            {office.commissionAgreement ? (
              <div className="space-y-2 text-sm text-ink-secondary">
                <p>
                  النوع:{" "}
                  <strong className="text-ink">
                    {office.commissionAgreement.type === "percentage"
                      ? `نسبة ${office.commissionAgreement.ratePercent ?? 0}%`
                      : formatPriceIqd(office.commissionAgreement.fixedAmountIqd)}
                  </strong>
                </p>
                {office.commissionAgreement.notes ? (
                  <p className="text-xs text-ink-muted">
                    {office.commissionAgreement.notes}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-ink-secondary">
                لم يتم تسجيل اتفاقية عمولة مخصصة بعد؛ تحدد إدارة مُلك اتفاقيات
                العمولة وتُعرض هنا للقراءة فقط لحماية البيانات المالية.
              </p>
            )}
          </Card>
        </div>
      ) : null}

      {/* Office Listings */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-ink">عقارات المكتب</h2>
        {listings.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="لا توجد عقارات مضافة للمكتب بعد"
            description="بعد تفعيل المكتب من قبل المدير العام، ستتمكن من نشر وإدارة عقارات مكتبك مباشرة من هنا."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {listings.map((item) => (
              <Card key={item.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <ModerationPill status={item.moderationStatus} />
                  <span className="text-sm font-bold text-gold tabular-nums">
                    {formatPriceIqd(item.priceIqd)}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-ink">{item.title}</h3>
                <p className="text-xs text-ink-secondary">{item.district}</p>
              </Card>
            ))}
          </div>
        )}
      </div>

      <FcmPermissionCard />
    </DashboardShell>
  );
}

export default function OfficeDashboardPage() {
  return (
    <RoleGate allowedRoles={["office", "super_admin"]}>
      {(profile) => <OfficeDashboardContent profile={profile} />}
    </RoleGate>
  );
}
