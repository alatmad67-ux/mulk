"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { Download, MoreVertical, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SESSION_DISMISS_KEY = "mulk-pwa-session-dismissed";
const emptySubscribe = () => () => {};

function getPwaEnvironmentSnapshot(): string {
  if (typeof window === "undefined") return "1:1:0:0:0";

  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

  // Session-only dismissal so uninstalling & revisiting or reloading browser always re-evaluates cleanly
  let sessionDismissed = false;
  try {
    sessionDismissed = window.sessionStorage.getItem(SESSION_DISMISS_KEY) === "1";
  } catch {
    sessionDismissed = false;
  }

  const ua = window.navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) &&
    !(window as Window & { MSStream?: unknown }).MSStream;
  const iosSafari =
    ios && /Safari/i.test(ua) && !/(CriOS|FxiOS|EdgiOS|OPiOS)/i.test(ua);
  const android = /Android/i.test(ua);

  return `${standalone ? "1" : "0"}:${sessionDismissed ? "1" : "0"}:${ios ? "1" : "0"}:${iosSafari ? "1" : "0"}:${android ? "1" : "0"}`;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedSession, setDismissedSession] = useState(false);
  const [installedNow, setInstalledNow] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [recheckTick, setRecheckTick] = useState(0);

  const envSnapshot = useSyncExternalStore(
    emptySubscribe,
    () => `${getPwaEnvironmentSnapshot()}:${recheckTick}`,
    () => "1:1:0:0:0:0"
  );
  const [
    standaloneFlag,
    sessionDismissedFlag,
    iosFlag,
    iosSafariFlag,
    androidFlag,
  ] = envSnapshot.split(":");

  const isStandalone = standaloneFlag === "1" || installedNow;
  const dismissed = dismissedSession || sessionDismissedFlag === "1";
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
      // Chromium only fires beforeinstallprompt when NOT currently installed (including after uninstall!)
      setInstalledNow(false);
      setDismissedSession(false);
      try {
        window.sessionStorage.removeItem(SESSION_DISMISS_KEY);
      } catch {
        // Ignore storage error
      }
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalledNow(true);
    };

    const handleVisibilityOrFocus = () => {
      setRecheckTick((n) => n + 1);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, []);

  function handleDismiss() {
    setDismissedSession(true);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(SESSION_DISMISS_KEY, "1");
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
        setInstalledNow(true);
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
    <div className="fixed bottom-20 left-4 right-4 z-30 mx-auto max-w-md md:bottom-6 md:left-6 md:right-auto print:hidden">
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
                ثبّت تطبيق مُلك على جهازك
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
                  وصول سريع لعقارات كربلاء بوضع الشاشة الكاملة دون الحاجة لفتح المتصفح.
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
                  للتثبيت على iPhone أو iPad: اضغط زر المشاركة{" "}
                  <Share className="inline h-3.5 w-3.5 text-gold" /> في Safari ثم اختر{" "}
                  <strong className="text-ink">«إضافة إلى الشاشة الرئيسية»</strong>.
                </p>
              ) : (
                <p className="text-xs leading-relaxed text-ink-secondary">
                  للتثبيت على iPhone، افتح الموقع في متصفح{" "}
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
