"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Bell, BellOff, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { getToken, onMessage } from "firebase/messaging";
import { isFcmClientConfigured, publicEnv } from "@/lib/env";
import { toSafeArabicError } from "@/lib/errors";
import { getFirebaseMessagingClient } from "@/lib/firebase/client";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const emptySubscribe = () => () => {};

function getNotificationSupportSnapshot(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator
  );
}

function getPermissionSnapshot(): NotificationPermission | "unsupported" {
  if (!getNotificationSupportSnapshot()) return "unsupported";
  return Notification.permission;
}

export function FcmPermissionCard() {
  const { profile } = useAuth();
  const fcmReady = isFcmClientConfigured();
  const supported = useSyncExternalStore(
    emptySubscribe,
    getNotificationSupportSnapshot,
    () => false
  );
  const initialPermission = useSyncExternalStore(
    emptySubscribe,
    getPermissionSnapshot,
    () => "default" as const
  );
  const [overridePermission, setOverridePermission] = useState<
    NotificationPermission | "unsupported" | null
  >(null);
  const permission = overridePermission ?? initialPermission;

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [foregroundAlert, setForegroundAlert] = useState<{
    title: string;
    body: string;
    link?: string;
  } | null>(null);
  const syncedTokenUidRef = useRef<string | null>(null);

  // Silent token refresh & foreground listener when user already granted permission
  useEffect(() => {
    if (!supported || !fcmReady || permission !== "granted") return;

    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        const messaging = await getFirebaseMessagingClient();
        if (!messaging || !active) return;

        unsubscribe = onMessage(messaging, (payload) => {
          const title = payload.notification?.title ?? "إشعار جديد من مُلك";
          const body = payload.notification?.body ?? "";
          const rawLink = payload.data?.link;
          const link =
            typeof rawLink === "string" && rawLink.startsWith("/")
              ? rawLink
              : undefined;
          setForegroundAlert({ title, body, link });
        });

        // Keep device FCM token fresh in Firestore when push is enabled
        if (
          profile?.uid &&
          profile.notificationPrefs?.pushEnabled &&
          syncedTokenUidRef.current !== profile.uid
        ) {
          syncedTokenUidRef.current = profile.uid;
          const registration = await navigator.serviceWorker.register("/sw.js", {
            scope: "/",
            updateViaCache: "none",
          });
          const refreshedToken = await getToken(messaging, {
            vapidKey: publicEnv.firebaseVapidKey,
            serviceWorkerRegistration: registration,
          });
          if (refreshedToken && active) {
            await fetch("/api/notifications/fcm-token", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token: refreshedToken }),
            });
          }
        }
      } catch {
        // Silent background refresh failure does not disturb UI
      }
    })();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [supported, fcmReady, permission, profile?.uid, profile?.notificationPrefs?.pushEnabled]);

  async function enableNotifications() {
    if (!supported) return;
    setFeedback(null);

    if (!fcmReady) {
      setFeedback(
        "خدمة إشعارات المتصفح غير متاحة مؤقتاً، يمكنك متابعة جميع التنبيهات داخل مركز الإشعارات."
      );
      return;
    }

    if (!profile) {
      setFeedback("سجّل دخولك أولاً لربط إشعارات هذا الجهاز بحسابك.");
      return;
    }

    setBusy(true);
    try {
      const result = await Notification.requestPermission();
      setOverridePermission(result);

      if (result !== "granted") {
        setFeedback(
          result === "denied"
            ? "تم رفض إذن الإشعارات من المتصفح. يمكنك تغييره من إعدادات الموقع في المتصفح."
            : "لم يتم منح إذن الإشعارات."
        );
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });

      const messaging = await getFirebaseMessagingClient();
      if (!messaging) {
        setFeedback("المتصفح الحالي لا يدعم استقبال إشعارات الويب.");
        return;
      }

      const token = await getToken(messaging, {
        vapidKey: publicEnv.firebaseVapidKey,
        serviceWorkerRegistration: registration,
      });

      if (!token) {
        setFeedback("تعذر الحصول على رمز الإشعارات لهذا المتصفح.");
        return;
      }

      const res = await fetch("/api/notifications/fcm-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (!res.ok) {
        throw new Error("تعذر حفظ رمز الإشعارات على الخادم.");
      }

      setFeedback("تم تفعيل الإشعارات الفورية لهذا الجهاز بنجاح بدون تكرار.");
    } catch (err) {
      setFeedback(
        toSafeArabicError(
          err,
          "تعذر تفعيل الإشعارات الفورية حالياً، يرجى المحاولة مجدداً."
        )
      );
    } finally {
      setBusy(false);
    }
  }

  async function disableNotifications() {
    if (!profile) return;
    setBusy(true);
    setFeedback(null);
    try {
      await fetch("/api/notifications/fcm-token", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      setFeedback("تم إيقاف الإشعارات الفورية (Push) في إعدادات حسابك.");
    } catch {
      setFeedback("تعذر تحديث تفضيلات الإشعارات.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-gold">
            {permission === "denied" ? (
              <BellOff className="h-5 w-5" />
            ) : (
              <Bell className="h-5 w-5" />
            )}
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-ink">
              إشعارات المتصفح والهاتف الفورية
            </h3>
            <p className="text-sm text-ink-secondary leading-relaxed">
              تصل التنبيهات المهمة فقط: الرسائل الجديدة، مراجعة الإعلانات، مواعيد
              المعاينة، تغيّر حالة العقار، مطابقة الطلبات، وتأكيد التوفر.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {permission === "granted" && profile?.notificationPrefs?.pushEnabled ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={disableNotifications}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              )}
              <span>مفعّلة — إيقاف</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || !supported || permission === "denied"}
              onClick={enableNotifications}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Bell className="h-4 w-4" />
              )}
              <span>تفعيل الإشعارات</span>
            </Button>
          )}
        </div>
      </div>

      {!supported ? (
        <p className="flex items-center gap-2 rounded-2xl bg-surface-muted px-3.5 py-2.5 text-xs text-ink-secondary">
          <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            على iPhone / iPad، ثبّت التطبيق على الشاشة الرئيسية أولاً لتفعيل إشعارات
            الويب (iOS 16.4+).
          </span>
        </p>
      ) : null}

      {permission === "denied" ? (
        <div className="rounded-2xl bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700 dark:text-rose-300 space-y-1">
          <p className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>إذن الإشعارات محظور حالياً في إعدادات المتصفح.</span>
          </p>
          <p>
            نحترم قرارك ولن نعيد إظهار نافذة الطلب تلقائياً. لإعادة التفعيل لاحقاً: اضغط
            على أيقونة القفل أو الإعدادات بجانب عنوان الموقع &larr; الأذونات &larr; الإشعارات
            &larr; سماح، ثم أعد تحميل الصفحة.
          </p>
        </div>
      ) : null}

      {feedback ? (
        <p className="rounded-2xl bg-surface-muted px-3.5 py-2.5 text-xs font-medium text-ink">
          {feedback}
        </p>
      ) : null}

      {foregroundAlert ? (
        <div className="rounded-2xl border border-gold/30 bg-gold-soft px-4 py-3 text-sm flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-ink">{foregroundAlert.title}</p>
            <p className="text-xs text-ink-secondary mt-0.5">{foregroundAlert.body}</p>
          </div>
          {foregroundAlert.link ? (
            <Link href={foregroundAlert.link}>
              <Button type="button" size="sm" variant="secondary">
                عرض
              </Button>
            </Link>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
