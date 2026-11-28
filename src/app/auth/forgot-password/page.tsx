"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const { firebaseReady, requestPasswordReset, error, clearError } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    clearError();
    setSent(false);
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch {
      // Error surfaced via AuthContext
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 pb-24">
      <Card className="space-y-5">
        <div className="space-y-1.5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-soft text-gold">
            <KeyRound className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-ink">استعادة كلمة المرور</h1>
          <p className="text-xs leading-relaxed text-ink-secondary">
            أدخل البريد الإلكتروني المسجل وسنرسل لك رابطاً لإعادة تعيين كلمة
            المرور.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            type="email"
            required
            dir="ltr"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          {error ? (
            <div className="flex items-start gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {sent ? (
            <div className="flex items-start gap-2 rounded-2xl bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                تم إرسال رابط استعادة كلمة المرور إلى {email}. تحقق من بريدك
                الإلكتروني.
              </span>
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
              <span>إرسال رابط الاستعادة</span>
            )}
          </Button>
        </form>

        <div className="border-t border-line pt-4 text-center text-xs">
          <Link href="/auth/login" className="font-semibold text-gold hover:underline">
            العودة إلى تسجيل الدخول
          </Link>
        </div>
      </Card>
    </div>
  );
}
