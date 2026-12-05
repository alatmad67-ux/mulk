"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { Download, MoreVertical, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SNOOZE_UNTIL_KEY = "mulk-pwa-banner-snoozed-until";
const SNOOZE_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const emptySubscribe = () => () => {};

function getPwaEnvironmentSnapshot(): string {
  if (typeof window === "undefined") return "1:1:0:0:0";
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

  const snoozedUntil = Number(
    window.localStorage.getItem(SNOOZE_UNTIL_KEY) ?? "0"
  );
  const dismissed =
    (Number.isFinite(snoozedUntil) && snoozedUntil > Date.now()) ||
    window.localStorage.getItem("mulk-pwa-banner-dismissed") === "1";

  const ua = window.navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) &&
    !(window as Window & { MSStream?: unknown }).MSStream;
  const iosSafari =
    ios && /Safari/i.test(ua) && !/(CriOS|FxiOS|EdgiOS|OPiOS)/i.test(ua);
  const android = /Android/i.test(ua);

  return `${standalone ? "1" : "0"}:${dismissed ? "1" : "0"}:${ios ? "1" : "0"}:${iosSafari ? "1" : "0"}:${android ? "1" : "0"}`;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedLocal, setDismissedLocal] = useState(false);
  const [installing, setInstalling] = useState(false);

  const envSnapshot = useSyncExternalStore(
    emptySubscribe,
    getPwaEnvironmentSnapshot,
    () => "1:1:0:0:0"
  );
  const [
    standaloneFlag,
    dismissedFlag,
    iosFlag,
    iosSafariFlag,
    androidFlag,
  ] = envSnapshot.split(":");

  const isStandalone = standaloneFlag === "1";
  const dismissed = dismissedLocal || dismissedFlag === "1";
  const isIos = iosFlag === "1";
  const isIosSafari = iosSafariFlag === "1";
  const isAndroid = androidFlag === "1";

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Silent in restricted private browser contexts
        });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setDismissedLocal(true);
      try {
        window.localStorage.setItem(
          SNOOZE_UNTIL_KEY,
          String(Date.now() + 365 * 24 * 60 * 60 * 1000)
        );
      } catch {
        // Ignore storage errors
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  function handleDismiss() {
    setDismissedLocal(true);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          SNOOZE_UNTIL_KEY,
          String(Date.now() + SNOOZE_DURATION_MS)
        );
      } catch {
        // Ignore storage errors
      }
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === "accepted") {
        setDismissedLocal(true);
      } else {
        handleDismiss();
      }
    } finally {
      setInstalling(false);
    }
  }

  if (isStandalone || dismissed || (!deferredPrompt && !isIos && !isAndroid)) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-4 right-4 z-30 mx-auto max-w-md md:bottom-6 md:left-6 md:right-auto">
      <div className="ios-card rounded-3xl border border-gold/30 p-4 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-gold/30 bg-navy">
            <Image
              src="/icons/icon-192x192.png"
              alt="شعار مُلك"
              fill
              sizes="44px"
              className="object-cover"
            />
          </div>

          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">
                ثبّت تطبيق مُلك على هاتفك
              </p>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="إغلاق تنبيه التثبيت"
                className="rounded-xl p-1 text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {deferredPrompt ? (
              <>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  وصول سريع لعقارات كربلاء، تصفح بوضع الشاشة الكاملة، وإشعارات فورية.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={installing}
                    onClick={handleInstallClick}
                  >
                    <Download className="h-4 w-4" />
                    <span>{installing ? "جارٍ التثبيت..." : "تثبيت تطبيق مُلك"}</span>
                  </Button>
                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="px-2 py-1 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                  >
                    لاحقاً
                  </button>
                </div>
              </>
            ) : isIos ? (
              isIosSafari ? (
                <p className="text-xs leading-relaxed text-ink-secondary">
                  لتثبيت التطبيق على iPhone أو iPad: اضغط زر المشاركة{" "}
                  <Share className="inline h-3.5 w-3.5 text-gold" /> أسفل الشاشة ثم اختر{" "}
                  <strong className="text-ink">«إضافة إلى الشاشة الرئيسية»</strong>.
                </p>
              ) : (
                <p className="text-xs leading-relaxed text-ink-secondary">
                  لتثبيت التطبيق على iPhone، افتح الموقع في متصفح{" "}
                  <strong className="text-ink">Safari</strong> ثم اضغط زر المشاركة{" "}
                  <Share className="inline h-3.5 w-3.5 text-gold" /> واختر «إضافة إلى الشاشة الرئيسية».
                </p>
              )
            ) : (
              <p className="text-xs leading-relaxed text-ink-secondary">
                للتثبيت على Android: افتح قائمة المتصفح{" "}
                <MoreVertical className="inline h-3.5 w-3.5 text-gold" /> ثم اختر{" "}
                <strong className="text-ink">«تثبيت التطبيق»</strong> أو{" "}
                <strong className="text-ink">«إضافة إلى الشاشة الرئيسية»</strong>.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
