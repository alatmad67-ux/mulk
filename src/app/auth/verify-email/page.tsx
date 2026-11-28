"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, MailCheck, RefreshCw } from "lucide-react";
import { getDashboardPathForRole } from "@/lib/auth/roles";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function VerifyEmailPage() {
  const {
    firebaseUser,
    profile,
    resendVerificationEmail,
    refreshProfile,
    error,
  } = useAuth();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleResend() {
    setBusy(true);
    setNotice(null);
    try {
      await resendVerificationEmail();
      setNotice("تم إعادة إرسال رسالة التحقق بنجاح.");
    } catch {
      // Error handled by context
    } finally {
      setBusy(false);
    }
  }

  async function handleRefresh() {
    setBusy(true);
    setNotice(null);
    const updated = await refreshProfile();
    if (updated?.emailVerified) {
      setNotice("تم توثيق بريدك الإلكتروني بنجاح.");
    } else {
      setNotice("لم يظهر التوثيق بعد؛ افتح رابط التحقق في بريدك ثم أعد الفحص.");
    }
    setBusy(false);
  }

  const verified = Boolean(firebaseUser?.emailVerified || profile?.emailVerified);

  return (
    <div className="mx-auto max-w-md px-4 py-12 pb-24">
      <Card className="space-y-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-soft text-gold">
          {verified ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-500" />
          ) : (
            <MailCheck className="h-6 w-6" />
          )}
        </div>

        <h1 className="text-xl font-bold text-ink">
          {verified ? "بريدك الإلكتروني موثّق" : "التحقق من البريد الإلكتروني"}
        </h1>

        <p className="text-sm leading-relaxed text-ink-secondary">
          {verified
            ? "حسابك موثق بالبريد الإلكتروني وجاهز للاستخدام."
            : firebaseUser?.email
              ? `أرسلنا رابط التحقق إلى ${firebaseUser.email}. بعد الضغط على الرابط، اضغط «تحقق من الحالة الآن».`
              : "يرجى تسجيل الدخول أولاً لعرض حالة التحقق من بريدك الإلكتروني."}
        </p>

        {notice ? (
          <p className="rounded-2xl bg-surface-muted p-3 text-xs text-ink">
            {notice}
          </p>
        ) : null}

        {error ? (
          <p className="rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        {firebaseUser ? (
          <div className="space-y-2.5">
            {!verified ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  className="w-full"
                  disabled={busy}
                  onClick={handleRefresh}
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  <span>تحقق من الحالة الآن</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={busy}
                  onClick={handleResend}
                >
                  إعادة إرسال رسالة التحقق
                </Button>
              </>
            ) : (
              <Link
                href={profile ? getDashboardPathForRole(profile.role) : "/dashboard"}
                className="block"
              >
                <Button variant="primary" className="w-full">
                  الانتقال إلى لوحة التحكم
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <Link href="/auth/login" className="block">
            <Button variant="primary" className="w-full">
              تسجيل الدخول
            </Button>
          </Link>
        )}
      </Card>
    </div>
  );
}
