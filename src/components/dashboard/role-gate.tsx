"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Lock, ShieldX } from "lucide-react";
import { getDashboardPathForRole, ROLE_LABELS_AR } from "@/lib/auth/roles";
import type { UserProfile, UserRole } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface RoleGateProps {
  allowedRoles: UserRole[];
  children: (profile: UserProfile) => ReactNode;
}

export function RoleGate({ allowedRoles, children }: RoleGateProps) {
  const { loading, profile, firebaseUser, needsOnboarding, firebaseReady } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14 space-y-4">
        <div className="h-10 w-56 animate-pulse rounded-2xl bg-surface-muted" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-32 animate-pulse rounded-3xl bg-surface-muted" />
          <div className="h-32 animate-pulse rounded-3xl bg-surface-muted" />
          <div className="h-32 animate-pulse rounded-3xl bg-surface-muted" />
        </div>
      </div>
    );
  }

  if (!profile && (needsOnboarding || firebaseUser)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card className="text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-soft text-gold">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-ink">
            أكمل اختيار نوع الحساب والبيانات
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            تم تسجيل دخولك بنجاح، ويتبقى خطوة واحدة لتحديد نوع حسابك وإكمال
            بياناتك قبل فتح لوحة التحكم.
          </p>
          <div className="flex justify-center pt-2">
            <Link href="/auth/complete-profile">
              <Button variant="primary">إكمال إعداد الحساب</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card className="text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-soft text-gold">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-ink">
            تسجيل الدخول مطلوب للوصول إلى لوحة التحكم
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {firebaseReady
              ? "يرجى تسجيل الدخول بحسابك في منصة مُلك للانتقال إلى لوحتك المخصصة."
              : process.env.NODE_ENV === "production"
                ? "خدمة تسجيل الدخول غير متاحة مؤقتاً ريثما تكتمل تهيئة المصادقة."
                : "إعدادات Firebase غير مهيأة في ملف البيئة بعد. أضف المفاتيح ثم سجّل دخولك."}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/auth/login">
              <Button variant="primary">تسجيل الدخول</Button>
            </Link>
            <Link href="/auth/register">
              <Button variant="secondary">إنشاء حساب</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card className="text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <ShieldX className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-ink">
            غير مصرح لك بالوصول إلى هذه اللوحة
          </h2>
          <p className="text-sm text-ink-secondary">
            حسابك الحالي مسجل بصلاحية:{" "}
            <strong className="text-ink">{ROLE_LABELS_AR[profile.role]}</strong>.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href={getDashboardPathForRole(profile.role)}>
              <Button variant="primary">الانتقال إلى لوحتي</Button>
            </Link>
            <Link href="/">
              <Button variant="secondary">العودة للرئيسية</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children(profile)}</>;
}
