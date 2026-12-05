"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCheck,
  CreditCard,
  Megaphone,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { toSafeArabicError } from "@/lib/errors";
import { cn, formatArabicDate } from "@/lib/utils";
import type { AppNotification, NotificationEventType } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

const EVENT_META: Record<
  NotificationEventType,
  { label: string; icon: typeof Bell }
> = {
  new_message: { label: "رسالة جديدة", icon: MessageSquare },
  listing_approved: { label: "اعتماد إعلان", icon: ShieldCheck },
  listing_rejected: { label: "ملاحظات إعلان", icon: AlertCircle },
  viewing_requested: { label: "طلب معاينة", icon: CalendarClock },
  viewing_confirmed: { label: "تأكيد معاينة", icon: CalendarClock },
  property_status_changed: { label: "تحديث عقار", icon: Bell },
  request_matched: { label: "تطابق طلب", icon: Sparkles },
  availability_reminder: { label: "تذكير التوفر", icon: Bell },
  payment_commission_update: { label: "مالية وعمولات", icon: CreditCard },
  promotional_campaign: { label: "إشعار ترويجي", icon: Megaphone },
};

export default function NotificationsPage() {
  const router = useRouter();
  const { profile, firebaseReady } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);

  const loading = Boolean(profile && loadedUid !== profile.uid);
  const unreadCount = items.filter((i) => !i.isRead).length;

  useEffect(() => {
    if (!profile) return;
    let active = true;

    fetch("/api/notifications", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("تعذر تحميل الإشعارات.");
        const json = (await res.json()) as { notifications?: AppNotification[] };
        if (active) {
          setItems(json.notifications ?? []);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(toSafeArabicError(err, "تعذر تحميل الإشعارات، يرجى المحاولة مجدداً."));
        }
      })
      .finally(() => {
        if (active) setLoadedUid(profile.uid);
      });

    if (!firebaseReady) {
      return () => {
        active = false;
      };
    }
    const db = getFirebaseDb();
    if (!db) {
      return () => {
        active = false;
      };
    }

    // Single-field where query (no orderBy) works without composite indexes
    const q = query(
      collection(db, COLLECTIONS.NOTIFICATIONS),
      where("recipientUid", "==", profile.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        if (!active) return;
        const sorted = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as AppNotification)
          .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
        setItems(sorted);
        setLoadedUid(profile.uid);
        setError(null);
      },
      () => {
        // Server API fetch already populated items cleanly
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [profile, firebaseReady]);

  async function markAsRead(notification: AppNotification) {
    if (notification.isRead) return;
    setItems((prev) =>
      prev.map((n) =>
        n.id === notification.id
          ? { ...n, isRead: true, readAt: new Date().toISOString() }
          : n
      )
    );
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: notification.id }),
    }).catch(() => {});
  }

  async function markAllAsRead() {
    if (unreadCount === 0) return;
    setBusyAll(true);
    const nowIso = new Date().toISOString();
    setItems((prev) =>
      prev.map((n) => (n.isRead ? n : { ...n, isRead: true, readAt: nowIso }))
    );
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
    } finally {
      setBusyAll(false);
    }
  }

  async function deleteNotification(id: string) {
    setItems((prev) => prev.filter((n) => n.id !== id));
    await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
  }

  async function handleOpenNotification(item: AppNotification) {
    await markAsRead(item);
    router.push(item.link || "/dashboard");
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">
            مركز الإشعارات
          </h1>
          <p className="text-sm text-ink-secondary">
            تنبيهات الرسائل، المعاينات، مراجعة العقارات، والعروض الترويجية
          </p>
        </div>

        {profile && unreadCount > 0 ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyAll}
            onClick={() => void markAllAsRead()}
          >
            <CheckCheck className="h-4 w-4 text-gold" />
            <span>تحديد الكل كمقروء ({unreadCount})</span>
          </Button>
        ) : null}
      </div>

      <FcmPermissionCard />

      {error ? (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {!profile ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="سجّل دخولك لعرض إشعاراتك"
          description="تحفظ منصة مُلك إشعارات المعاينات والرسائل والموافقات والطلبات داخل حسابك بشكل آمن وبدون تكرار."
          action={
            <Link href="/auth/login">
              <Button variant="primary" size="sm">
                تسجيل الدخول
              </Button>
            </Link>
          }
        />
      ) : loading ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-3xl bg-surface-muted" />
          <div className="h-24 animate-pulse rounded-3xl bg-surface-muted" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="لا توجد إشعارات جديدة"
          description="ستظهر هنا تنبيهات الرسائل، مراجعة الإعلانات، مواعيد المعاينات، ومطابقات الطلبات العقارية."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const meta = EVENT_META[item.eventType] ?? {
              label: "إشعار",
              icon: Bell,
            };
            const Icon = meta.icon;
            return (
              <Card
                key={item.id}
                className={cn(
                  "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
                  !item.isRead && "border-gold/45 bg-gold-soft/20"
                )}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => void handleOpenNotification(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void handleOpenNotification(item);
                    }
                  }}
                  className="flex-1 space-y-1.5 cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                      <Icon className="h-3 w-3 text-gold" />
                      <span>{meta.label}</span>
                    </span>
                    <Badge tone={item.isRead ? "neutral" : "gold"}>
                      {item.isRead ? "مقروء" : "جديد"}
                    </Badge>
                    <span className="text-xs text-ink-muted">
                      {formatArabicDate(item.createdAt)}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-ink">{item.title}</h2>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {item.body}
                  </p>
                  {item.imageUrl ? (
                    <div className="pt-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="max-h-40 rounded-2xl border border-line object-cover"
                      />
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!item.isRead ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void markAsRead(item)}
                    >
                      <CheckCheck className="h-4 w-4" />
                      <span>كمقروء</span>
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleOpenNotification(item)}
                  >
                    فتح
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label="حذف الإشعار"
                    onClick={() => void deleteNotification(item.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
