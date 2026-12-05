"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import {
  Building2,
  Camera,
  CheckCircle2,
  Edit3,
  Loader2,
  PlusCircle,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  AVAILABILITY_LABELS_AR,
  KARBALA_DISTRICTS,
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { toSafeArabicError } from "@/lib/errors";
import { formatAreaSqm, formatPriceIqd } from "@/lib/utils";
import type {
  AvailabilityStatus,
  PhotographyBooking,
  PropertyListing,
  UserProfile,
} from "@/types/domain";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/dashboard/role-gate";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";
import { AvailabilityPill, ModerationPill } from "@/components/ui/status-pill";

function OwnerDashboardContent({ profile }: { profile: UserProfile }) {
  const [listings, setListings] = useState<PropertyListing[]>([]);
  const [bookings, setBookings] = useState<PhotographyBooking[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Photography booking form
  const [showPhotoForm, setShowPhotoForm] = useState(false);
  const [photoDistrict, setPhotoDistrict] = useState<string>(KARBALA_DISTRICTS[0]);
  const [photoDate, setPhotoDate] = useState("");
  const [photoAddress, setPhotoAddress] = useState("");
  const [photoNotes, setPhotoNotes] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;

    const unsubProps = onSnapshot(
      query(
        collection(db, COLLECTIONS.PROPERTIES),
        where("ownerUid", "==", profile.uid),
        orderBy("createdAt", "desc")
      ),
      (snap) =>
        setListings(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PropertyListing)
        ),
      () => {}
    );

    const unsubPhoto = onSnapshot(
      query(
        collection(db, COLLECTIONS.PHOTOGRAPHY_BOOKINGS),
        where("requesterUid", "==", profile.uid),
        orderBy("createdAt", "desc")
      ),
      (snap) =>
        setBookings(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PhotographyBooking)
        ),
      () => {}
    );

    return () => {
      unsubProps();
      unsubPhoto();
    };
  }, [profile.uid]);

  async function updateListing(
    id: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setBusyId(id);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/properties/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر تحديث العقار.");
      setFeedback(successMsg);
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر التحديث."));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteDraft(id: string) {
    if (!window.confirm("حذف هذه المسودة نهائياً؟")) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/properties/${id}`, { method: "DELETE" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر حذف الإعلان.");
      setFeedback("تم حذف الإعلان.");
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر الحذف."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleBookPhotography(e: FormEvent) {
    e.preventDefault();
    setBookingBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/photography", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district: photoDistrict,
          preferredDate: photoDate,
          addressDetails: photoAddress,
          notes: photoNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر حجز التصوير.");
      setFeedback("تم تسجيل طلب التصوير الاحترافي وسيتواصل معك فريق مُلك.");
      setShowPhotoForm(false);
      setPhotoDate("");
      setPhotoAddress("");
      setPhotoNotes("");
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر الحجز."));
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <DashboardShell
      title="لوحة صاحب العقار"
      subtitle="أضف عقاراتك في كربلاء، عدّل إعلاناتك، حدّث حالة التوفر، واحجز التصوير الاحترافي."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowPhotoForm((s) => !s)}
          >
            <Camera className="h-4 w-4 text-gold" />
            <span>حجز تصوير احترافي</span>
          </Button>
          <Link href="/properties/new">
            <Button variant="primary" size="sm">
              <PlusCircle className="h-4 w-4" />
              <span>إضافة عقار جديد</span>
            </Button>
          </Link>
        </div>
      }
    >
      <Card className="flex items-start gap-3 border-gold/25 bg-gold-soft/40">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
        <p className="text-xs leading-relaxed text-ink-secondary">
          <strong className="text-ink">آلية إدارة مُلك للملاك الأفراد:</strong>{" "}
          أنت تضيف وتدير بيانات عقارك وحالته، بينما تتولى إدارة مُلك مراجعة
          الإعلان، الرد على استفسارات الزبائن، وتنسيق مواعيد المعاينة وإتمام
          الصفقات.
        </p>
      </Card>

      {feedback ? (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      {showPhotoForm ? (
        <Card className="space-y-4">
          <h2 className="text-base font-bold text-ink">
            حجز جلسة تصوير احترافي للعقار
          </h2>
          <form onSubmit={handleBookPhotography} className="grid gap-3 sm:grid-cols-2">
            <Select
              value={photoDistrict}
              onChange={(e) => setPhotoDistrict(e.target.value)}
            >
              {KARBALA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              required
              dir="ltr"
              value={photoDate}
              onChange={(e) => setPhotoDate(e.target.value)}
            />
            <Input
              placeholder="العنوان التفصيلي / أقرب نقطة دالة"
              value={photoAddress}
              onChange={(e) => setPhotoAddress(e.target.value)}
            />
            <Textarea
              placeholder="ملاحظات إضافية..."
              value={photoNotes}
              onChange={(e) => setPhotoNotes(e.target.value)}
              className="sm:col-span-2"
            />
            <div className="sm:col-span-2 flex gap-2">
              <Button type="submit" variant="primary" size="sm" disabled={bookingBusy}>
                {bookingBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>تأكيد طلب التصوير</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowPhotoForm(false)}
              >
                إلغاء
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">
            عقاراتي ({listings.length})
          </h2>
          <Link href="/properties/new">
            <Button variant="secondary" size="sm">
              + عقار جديد
            </Button>
          </Link>
        </div>

        {listings.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="لم تضف أي عقار بعد"
            description="اضغط على «إضافة عقار جديد» لإنشاء إعلانك بخطوات واضحة مع رفع الصور."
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
                    <h3 className="text-sm font-bold text-ink">{item.title}</h3>
                    <ModerationPill status={item.moderationStatus} />
                    <AvailabilityPill status={item.availabilityStatus} />
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {item.district} · {PROPERTY_PURPOSE_LABELS[item.purpose]} ·{" "}
                    {PROPERTY_TYPE_LABELS[item.propertyType]} ·{" "}
                    {formatAreaSqm(item.areaSqm)} · {formatPriceIqd(item.priceIqd)}
                  </p>
                  {item.moderationNotes ? (
                    <p className="text-xs text-rose-600 dark:text-rose-400">
                      ملاحظة الإدارة: {item.moderationNotes}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={item.availabilityStatus}
                    disabled={busyId === item.id}
                    onChange={(e) =>
                      void updateListing(
                        item.id,
                        { availabilityStatus: e.target.value as AvailabilityStatus },
                        "تم تحديث حالة توفر العقار."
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

                  {item.moderationStatus === "draft" ||
                  item.moderationStatus === "changes_requested" ? (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void updateListing(
                          item.id,
                          { submitAction: "submit" },
                          "تم إرسال الإعلان للمراجعة."
                        )
                      }
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>إرسال للمراجعة</span>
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
                      disabled={busyId === item.id}
                      onClick={() => void deleteDraft(item.id)}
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

      {bookings.length > 0 ? (
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-ink">
            طلبات التصوير الاحترافي ({bookings.length})
          </h2>
          <div className="space-y-2">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-2xl border border-line p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-ink">
                    {b.district} · {b.preferredDate}
                  </p>
                  <p className="text-ink-muted">{b.addressDetails}</p>
                </div>
                <Badge tone={b.status === "completed" ? "success" : "warning"}>
                  {b.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <FcmPermissionCard />
    </DashboardShell>
  );
}

export default function OwnerDashboardPage() {
  return (
    <RoleGate allowedRoles={["owner"]}>
      {(profile) => <OwnerDashboardContent profile={profile} />}
    </RoleGate>
  );
}
