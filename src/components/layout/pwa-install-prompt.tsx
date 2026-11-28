"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "mulk-pwa-banner-dismissed";
const emptySubscribe = () => () => {};

function getPwaEnvironmentSnapshot(): string {
  if (typeof window === "undefined") return "server";
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const dismissed = window.localStorage.getItem(DISMISS_KEY) === "1";
  const ua = window.navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) &&
    !(window as Window & { MSStream?: unknown }).MSStream;
  return `${standalone ? "1" : "0"}:${dismissed ? "1" : "0"}:${ios ? "1" : "0"}`;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedLocal, setDismissedLocal] = useState(false);

  const envSnapshot = useSyncExternalStore(
    emptySubscribe,
    getPwaEnvironmentSnapshot,
    () => "1:1:0"
  );
  const [standaloneFlag, dismissedFlag, iosFlag] = envSnapshot.split(":");
  const isStandalone = standaloneFlag === "1";
  const dismissed = dismissedLocal || dismissedFlag === "1";
  const isIos = iosFlag === "1";

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register unified PWA & Push service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Registration errors are silent in unsupported private modes
        });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () =>
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  function handleDismiss() {
    setDismissedLocal(true);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DISMISS_KEY, "1");
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    handleDismiss();
  }

  if (isStandalone || dismissed || (!deferredPrompt && !isIos)) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-4 right-4 z-30 mx-auto max-w-md md:bottom-6 md:left-6 md:right-auto">
      <div className="ios-card rounded-3xl border border-gold/25 p-4 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-navy text-gold">
            <Smartphone className="h-5 w-5" />
          </div>

          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">
                تثبيت تطبيق مُلك على جهازك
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
                  احصل على تجربة أسرع بوضع الشاشة الكاملة وتنبيهات فورية للعقارات
                  في كربلاء.
                </p>
                <div className="pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={handleInstallClick}
                  >
                    <Download className="h-4 w-4" />
                    <span>تثبيت الآن</span>
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-xs leading-relaxed text-ink-secondary">
                على iPhone أو iPad: اضغط زر المشاركة{" "}
                <Share className="inline h-3.5 w-3.5 text-gold" /> ثم اختر{" "}
                <strong className="text-ink">إضافة إلى الشاشة الرئيسية</strong>.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
