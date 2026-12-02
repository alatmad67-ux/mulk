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
  Edit3,
  ExternalLink,
  Loader2,
  MessageSquare,
  PlusCircle,
  Send,
  Trash2,
} from "lucide-react";
import { AVAILABILITY_LABELS_AR } from "@/lib/constants/karbala";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { formatArabicDate, formatPriceIqd } from "@/lib/utils";
import type {
  AvailabilityStatus,
  Conversation,
  PropertyListing,
  RealEstateOffice,
  UserProfile,
  ViewingAppointment,
} from "@/types/domain";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/dashboard/role-gate";
import { CloudinaryUploadField } from "@/components/ui/cloudinary-upload-field";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";
import {
  AvailabilityPill,
  ModerationPill,
  OfficeStatusPill,
} from "@/components/ui/status-pill";

function OfficeDashboardContent({ profile }: { profile: UserProfile }) {
  const [office, setOffice] = useState<RealEstateOffice | null>(null);
  const [listings, setListings] = useState<PropertyListing[]>([]);
  const [viewings, setViewings] = useState<ViewingAppointment[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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

    const unsubViewings = onSnapshot(
      query(
        collection(db, COLLECTIONS.VIEWINGS),
        where("handlerUid", "==", profile.uid),
        orderBy("createdAt", "desc")
      ),
      (snap) =>
        setViewings(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ViewingAppointment)
        ),
      () => {}
    );

    const unsubConvs = onSnapshot(
      query(
        collection(db, COLLECTIONS.CONVERSATIONS),
        where("participantUids", "array-contains", profile.uid),
        orderBy("lastMessageAt", "desc")
      ),
      (snap) =>
        setConversations(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Conversation)
        ),
      () => {}
    );

    return () => {
      unsubOffice();
      unsubListings();
      unsubViewings();
      unsubConvs();
    };
  }, [profile.officeId, profile.uid]);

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

  async function updateListing(
    id: string,
    payload: Record<string, unknown>,
    msg: string
  ) {
    setBusyId(id);
    setSavedNotice(null);
    try {
      const res = await fetch(`/api/properties/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) setSavedNotice(msg);
    } finally {
      setBusyId(null);
    }
  }

  async function updateViewing(
    id: string,
    status: "confirmed" | "completed" | "cancelled",
    confirmedDateTime?: string
  ) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/viewings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, confirmedDateTime }),
      });
      if (res.ok) setSavedNotice("تم تحديث موعد المعاينة.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <DashboardShell
      title={office ? `لوحة مكتب: ${office.name}` : "لوحة المكتب العقاري"}
      subtitle="حساب واحد للمكتب — إدارة الإعلانات، المحادثات، ومواعيد المعاينة في كربلاء المقدسة."
      actions={
        <div className="flex flex-wrap gap-2">
          {office?.status === "active" ? (
            <>
              <Link href="/properties/new">
                <Button variant="primary" size="sm">
                  <PlusCircle className="h-4 w-4" />
                  <span>إضافة عقار للمكتب</span>
                </Button>
              </Link>
              <Link href={`/offices/${office.slug}`}>
                <Button variant="secondary" size="sm">
                  <ExternalLink className="h-4 w-4" />
                  <span>الصفحة العامة</span>
                </Button>
              </Link>
            </>
          ) : null}
        </div>
      }
    >
      {office && office.status !== "active" ? (
        <Card className="border-amber-500/30 bg-amber-500/10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">حالة اعتماد المكتب</h2>
            <OfficeStatusPill status={office.status} />
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            يخضع تفعيل حساب المكتب العقاري لموافقة المدير العام. بعد الاعتماد
            ستظهر صفحتك العامة ويمكنك نشر العقارات واستقبال الاستفسارات.
          </p>
        </Card>
      ) : null}

      {savedNotice ? (
        <p className="flex items-center gap-1.5 rounded-2xl bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedNotice}</span>
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">إعلانات المكتب</p>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {listings.length}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">المحادثات</p>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {conversations.length}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">طلبات المعاينة</p>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {viewings.length}
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-ink-muted">اتفاقية العمولة</p>
          <p className="text-sm font-semibold text-gold">
            {office?.commissionAgreement
              ? office.commissionAgreement.type === "percentage"
                ? `${office.commissionAgreement.ratePercent}%`
                : formatPriceIqd(office.commissionAgreement.fixedAmountIqd ?? 0)
              : "تُحدد مع الإدارة"}
          </p>
        </Card>
      </div>

      {/* Office Listings */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">
            إعلانات المكتب ({listings.length})
          </h2>
          {office?.status === "active" ? (
            <Link href="/properties/new">
              <Button size="sm" variant="secondary">
                + عقار جديد
              </Button>
            </Link>
          ) : null}
        </div>

        {listings.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="لا توجد عقارات للمكتب بعد"
            description="بعد تفعيل المكتب، أضف عقارك الأول ليظهر في دليل المكتب والبحث العام."
          />
        ) : (
          <div className="space-y-3">
            {listings.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">{item.title}</span>
                    <ModerationPill status={item.moderationStatus} />
                    <AvailabilityPill status={item.availabilityStatus} />
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {item.district} · {formatPriceIqd(item.priceIqd)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={item.availabilityStatus}
                    disabled={busyId === item.id}
                    onChange={(e) =>
                      void updateListing(
                        item.id,
                        { availabilityStatus: e.target.value as AvailabilityStatus },
                        "تم تحديث حالة العقار."
                      )
                    }
                    className="h-9 w-32 text-xs"
                  >
                    {Object.entries(AVAILABILITY_LABELS_AR).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>

                  {item.moderationStatus === "draft" ? (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        void updateListing(
                          item.id,
                          { submitAction: "submit" },
                          "تم إرسال الإعلان للمراجعة."
                        )
                      }
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>إرسال</span>
                    </Button>
                  ) : null}

                  <Link href={`/properties/${item.id}/edit`}>
                    <Button size="sm" variant="secondary">
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </Button>
                  </Link>

                  {item.moderationStatus !== "approved" ? (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        if (!window.confirm("حذف الإعلان؟")) return;
                        await fetch(`/api/properties/${item.id}`, {
                          method: "DELETE",
                        });
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Viewings & Conversations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-gold" />
            <h2 className="text-base font-bold text-ink">
              طلبات المعاينة الواردة ({viewings.length})
            </h2>
          </div>
          {viewings.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" />}
              title="لا توجد طلبات معاينة"
              description="ستظهر هنا طلبات المعاينة الخاصة بعقارات مكتبك."
            />
          ) : (
            <div className="space-y-2.5">
              {viewings.map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl border border-line p-3.5 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-ink">{v.propertyTitle}</span>
                    <Badge tone={v.status === "confirmed" ? "success" : "warning"}>
                      {v.status}
                    </Badge>
                  </div>
                  <p className="text-ink-secondary">
                    {v.customerName} ({v.customerPhone || "بدون رقم"}) ·{" "}
                    {v.preferredDate} ({v.preferredSlot})
                  </p>
                  {v.status === "requested" ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busyId === v.id}
                        onClick={() =>
                          void updateViewing(
                            v.id,
                            "confirmed",
                            `${v.preferredDate} ${v.preferredSlot}`
                          )
                        }
                      >
                        تأكيد الموعد
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busyId === v.id}
                        onClick={() => void updateViewing(v.id, "cancelled")}
                      >
                        إلغاء
                      </Button>
                    </div>
                  ) : v.status === "confirmed" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === v.id}
                      onClick={() => void updateViewing(v.id, "completed")}
                    >
                      تمت المعاينة
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-gold" />
            <h2 className="text-base font-bold text-ink">
              محادثات الزبائن ({conversations.length})
            </h2>
          </div>
          {conversations.length === 0 ? (
            <EmptyState
              icon={<MessageSquare className="h-5 w-5" />}
              title="لا توجد محادثات بعد"
              description="ستظهر هنا رسائل الزبائن حول عقارات المكتب."
            />
          ) : (
            <div className="space-y-2.5">
              {conversations.map((c) => (
                <Link
                  key={c.id}
                  href={`/conversations/${c.id}`}
                  className="block rounded-2xl border border-line p-3.5 hover:border-gold/50 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-ink">
                      {c.propertyTitle || "استفسار عقاري"}
                    </span>
                    <span className="text-ink-muted">
                      {formatArabicDate(c.lastMessageAt)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs text-ink-secondary">
                    {c.lastMessageText}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Office Metadata & Logo */}
      {office ? (
        <Card className="space-y-4">
          <h2 className="text-base font-bold text-ink">
            ملف المكتب العقاري وشعاره
          </h2>
          <CloudinaryUploadField
            purpose="office_logo"
            label="شعار المكتب"
            onUploaded={(asset) => void handleLogoUploaded(asset.secureUrl)}
          />
          <form onSubmit={handleSaveOfficeInfo} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  رقم هاتف المكتب
                </label>
                <Input
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  العنوان التفصيلي
                </label>
                <Input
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
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>حفظ بيانات المكتب</span>
            </Button>
          </form>
        </Card>
      ) : null}

      <FcmPermissionCard />
    </DashboardShell>
  );
}

export default function OfficeDashboardPage() {
  return (
    <RoleGate allowedRoles={["office"]}>
      {(profile) => <OfficeDashboardContent profile={profile} />}
    </RoleGate>
  );
}
