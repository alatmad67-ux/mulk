"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, LogIn, Mail, Lock } from "lucide-react";
import { getDashboardPathForRole } from "@/lib/auth/roles";
import { useAuth } from "@/components/providers/auth-provider";
import { MulkLogo } from "@/components/brand/mulk-logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const {
    firebaseReady,
    loading,
    profile,
    needsOnboarding,
    loginWithEmail,
    loginWithGoogle,
    error,
    clearError,
  } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (needsOnboarding) {
      router.replace("/auth/complete-profile");
    } else if (profile) {
      router.replace(getDashboardPathForRole(profile.role));
    }
  }, [loading, profile, needsOnboarding, router]);

  async function handleEmailLogin(e: FormEvent) {
    e.preventDefault();
    clearError();
    setSubmitting(true);
    try {
      const result = await loginWithEmail(email, password);
      if (result.needsOnboarding || !result.profile) {
        router.push("/auth/complete-profile");
      } else {
        router.push(getDashboardPathForRole(result.profile.role));
      }
    } catch {
      // Error surfaced through AuthContext
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    clearError();
    setSubmitting(true);
    try {
      const result = await loginWithGoogle();
      if (result.needsOnboarding || !result.profile) {
        router.push("/auth/complete-profile");
      } else {
        router.push(getDashboardPathForRole(result.profile.role));
      }
    } catch {
      // Error surfaced through AuthContext
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14 pb-24">
      <div className="mb-6 flex flex-col items-center text-center space-y-2">
        <MulkLogo size="lg" />
        <h1 className="text-2xl font-bold text-ink">تسجيل الدخول إلى مُلك</h1>
        <p className="text-sm text-ink-secondary">
          عقارات كربلاء المقدسة — دخول آمن عبر Google أو البريد الإلكتروني
        </p>
      </div>

      <Card className="space-y-5">
        {!firebaseReady ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            خدمة تسجيل الدخول غير متاحة مؤقتاً، يرجى المحاولة بعد قليل.
          </div>
        ) : null}

        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={submitting || !firebaseReady}
          onClick={handleGoogleLogin}
        >
          <span>المتابعة باستخدام حساب Google</span>
        </Button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-line" />
          <span className="mx-3 shrink text-xs text-ink-muted">
            أو بالبريد الإلكتروني
          </span>
          <div className="flex-grow border-t border-line" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
              <Mail className="h-3.5 w-3.5 text-gold" />
              <span>البريد الإلكتروني</span>
            </label>
            <Input
              type="email"
              required
              dir="ltr"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                <Lock className="h-3.5 w-3.5 text-gold" />
                <span>كلمة المرور</span>
              </label>
              <Link
                href="/auth/forgot-password"
                className="text-xs font-medium text-gold hover:underline"
              >
                نسيت كلمة المرور؟
              </Link>
            </div>
            <Input
              type="password"
              required
              dir="ltr"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={submitting || !firebaseReady}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            <span>دخول</span>
          </Button>
        </form>

        <p className="border-t border-line pt-4 text-center text-xs text-ink-secondary">
          ليس لديك حساب بعد؟{" "}
          <Link
            href="/auth/register"
            className="font-semibold text-gold hover:underline"
          >
            أنشئ حساباً جديداً
          </Link>
        </p>
      </Card>
    </div>
  );
}
