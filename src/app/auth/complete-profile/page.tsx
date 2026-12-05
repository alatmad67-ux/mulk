"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Home,
  Loader2,
  LogOut,
  User,
} from "lucide-react";
import {
  getDashboardPathForRole,
  isRegisterableRole,
  ROLE_DESCRIPTIONS_AR,
  ROLE_LABELS_AR,
} from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { MulkLogo } from "@/components/brand/mulk-logo";
import {
  createInitialOfficeFormValues,
  OfficeDetailsFields,
  type OfficeFormValues,
} from "@/components/auth/office-details-fields";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type RegisterRole = Exclude<UserRole, "super_admin">;

const ROLE_ICONS: Record<RegisterRole, typeof User> = {
  customer: User,
  owner: Home,
  office: Building2,
};

function CompleteProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedParam = searchParams.get("role");
  const initialRole: RegisterRole = isRegisterableRole(requestedParam)
    ? requestedParam
    : "customer";

  const {
    loading,
    firebaseUser,
    profile,
    needsOnboarding,
    onboardingPrefill,
    completeOnboarding,
    logout,
    error,
    clearError,
  } = useAuth();

  const [role, setRole] = useState<RegisterRole>(initialRole);
  const [displayNameOverride, setDisplayNameOverride] = useState<string | null>(
    null
  );
  const [phone, setPhone] = useState("");
  const [officeForm, setOfficeForm] = useState<OfficeFormValues>(
    createInitialOfficeFormValues
  );
  const [submitting, setSubmitting] = useState(false);

  const displayName =
    displayNameOverride ?? onboardingPrefill?.displayName ?? "";

  // Existing complete users never re-enter onboarding
  useEffect(() => {
    if (!loading && profile) {
      router.replace(getDashboardPathForRole(profile.role));
    }
  }, [loading, profile, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    clearError();
    setSubmitting(true);

    try {
      const completed = await completeOnboarding({
        role,
        displayName,
        phone: role === "office" ? officeForm.phone || phone : phone,
        officeDetails:
          role === "office"
            ? {
                name: officeForm.name,
                responsibleName: officeForm.responsibleName || displayName,
                licenseNumber: officeForm.licenseNumber,
                governorate: officeForm.governorate,
                district: officeForm.district,
                address: officeForm.address,
                phone: officeForm.phone || phone,
                whatsapp: officeForm.whatsapp || officeForm.phone || phone,
                bio: officeForm.bio,
                logoUrl: officeForm.logoUrl,
                coverUrl: officeForm.coverUrl,
                lat: officeForm.lat,
                lng: officeForm.lng,
                establishedYear: officeForm.establishedYear
                  ? Number(officeForm.establishedYear)
                  : null,
              }
            : undefined,
      });

      router.replace(getDashboardPathForRole(completed.role));
    } catch {
      // Handled via AuthContext error state
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
      </div>
    );
  }

  if (profile) {
    return null;
  }

  if (!firebaseUser && !needsOnboarding) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 pb-24">
        <Card className="text-center space-y-4">
          <MulkLogo size="md" className="mx-auto" />
          <h1 className="text-xl font-bold text-ink">تسجيل الدخول مطلوب</h1>
          <p className="text-sm text-ink-secondary">
            سجّل الدخول عبر Google أو أنشئ حساباً جديداً لاختيار نوع الحساب وإكمال
            بياناتك.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/auth/login">
              <Button variant="primary">تسجيل الدخول</Button>
            </Link>
            <Link href="/auth/register">
              <Button variant="secondary">حساب جديد</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12 pb-24">
      <div className="mb-6 flex flex-col items-center text-center space-y-2">
        <MulkLogo size="lg" />
        <h1 className="text-2xl font-bold text-ink">إكمال إعداد حسابك في مُلك</h1>
        <p className="text-sm text-ink-secondary">
          اختر نوع الحساب واستكمل البيانات المطلوبة للانطلاق
          {onboardingPrefill?.email ? ` (${onboardingPrefill.email})` : ""}
        </p>
      </div>

      <Card className="space-y-6">
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-ink-secondary">
            الخطوة 1: اختر نوع الحساب
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            {(["customer", "owner", "office"] as const).map((itemRole) => {
              const Icon = ROLE_ICONS[itemRole];
              const active = role === itemRole;
              return (
                <button
                  key={itemRole}
                  type="button"
                  onClick={() => setRole(itemRole)}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-right transition-all cursor-pointer",
                    active
                      ? "border-gold bg-gold-soft/70 ring-1 ring-gold/40"
                      : "border-line bg-surface hover:border-line-strong"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        active ? "text-gold" : "text-ink-muted"
                      )}
                    />
                    <span className="text-sm font-bold text-ink">
                      {ROLE_LABELS_AR[itemRole]}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-ink-secondary">
                    {ROLE_DESCRIPTIONS_AR[itemRole]}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                الاسم الكامل *
              </label>
              <Input
                type="text"
                required
                placeholder="مثال: حسين علي الموسوي"
                value={displayName}
                onChange={(e) => setDisplayNameOverride(e.target.value)}
              />
            </div>

            {role !== "office" ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  {role === "owner" ? "رقم الهاتف *" : "رقم الهاتف (اختياري)"}
                </label>
                <Input
                  type="tel"
                  required={role === "owner"}
                  dir="ltr"
                  placeholder="077XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            ) : null}
          </div>

          {role === "office" ? (
            <OfficeDetailsFields
              value={officeForm}
              onChange={setOfficeForm}
              allowMediaUpload
            />
          ) : null}

          {error ? (
            <div className="flex items-start gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void logout().then(() => router.push("/auth/login"))}
            >
              <LogOut className="h-4 w-4" />
              <span>استخدام حساب آخر</span>
            </Button>

            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>
                {role === "office"
                  ? "إرسال طلب اعتماد المكتب"
                  : "حفظ البيانات والمتابعة"}
              </span>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default function CompleteProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-14">
          <div className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
        </div>
      }
    >
      <CompleteProfileContent />
    </Suspense>
  );
}
