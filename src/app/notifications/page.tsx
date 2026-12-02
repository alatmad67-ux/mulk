"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { Bell, CheckCheck } from "lucide-react";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { formatArabicDate } from "@/lib/utils";
import type { AppNotification } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotificationsPage() {
  const { profile, firebaseReady } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const loading = Boolean(profile && firebaseReady && loadedUid !== profile.uid);

  useEffect(() => {
    if (!profile || !firebaseReady) {
      return;
    }

    const db = getFirebaseDb();
    if (!db) {
      return;
    }

    const q = query(
      collection(db, COLLECTIONS.NOTIFICATIONS),
      where("recipientUid", "==", profile.uid),
      orderBy("createdAt", "desc"),
      limit(30)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setItems(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AppNotification)
        );
        setLoadedUid(profile.uid);
      },
      () => {
        setLoadedUid(profile.uid);
      }
    );

    return () => unsubscribe();
  }, [profile, firebaseReady]);

  async function markAsRead(notification: AppNotification) {
    if (notification.isRead) return;
    const db = getFirebaseDb();
    if (!db) return;
    await updateDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notification.id), {
      isRead: true,
      readAt: new Date().toISOString(),
    });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-14">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">مركز الإشعارات</h1>
        <p className="text-sm text-ink-secondary">
          سجل الإشعارات الداخلية المرتبط بـ Firestore وإعدادات التنبيهات الفورية
          (FCM).
        </p>
      </div>

      <FcmPermissionCard />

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
          {items.map((item) => (
            <Card
              key={item.id}
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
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
                    onClick={() => markAsRead(item)}
                  >
                    <CheckCheck className="h-4 w-4" />
                    <span>تحديد كمقروء</span>
                  </Button>
                ) : null}
                <Link href={item.link || "/dashboard"}>
                  <Button type="button" size="sm" variant="secondary">
                    فتح
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
