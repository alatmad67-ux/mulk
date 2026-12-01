"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Home,
  Loader2,
  User,
  UserPlus,
} from "lucide-react";
import { KARBALA_DISTRICTS } from "@/lib/constants/karbala";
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
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

type RegisterRole = Exclude<UserRole, "super_admin">;

const ROLE_ICONS: Record<RegisterRole, typeof User> = {
  customer: User,
  owner: Home,
  office: Building2,
};

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRoleParam = searchParams.get("role");
  const defaultRole: RegisterRole = isRegisterableRole(initialRoleParam)
    ? initialRoleParam
    : "customer";

  const {
    firebaseReady,
    registerWithEmail,
    loginWithGoogle,
    error,
    clearError,
  } = useAuth();

  const [role, setRole] = useState<RegisterRole>(defaultRole);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");

  // Office fields (only when role === "office")
  const [officeName, setOfficeName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [officeDistrict, setOfficeDistrict] = useState<string>(
    KARBALA_DISTRICTS[0]
  );
  const [officeAddress, setOfficeAddress] = useState("");
  const [officeBio, setOfficeBio] = useState("");

  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    clearError();
    setSubmitting(true);

    try {
      const profile = await registerWithEmail({
        email,
        password,
        displayName,
        phone,
        role,
        officeDetails:
          role === "office"
            ? {
                name: officeName,
                licenseNumber,
                district: officeDistrict,
                address: officeAddress,
                phone,
                whatsapp: phone,
                bio: officeBio,
              }
            : undefined,
      });

      router.push(getDashboardPathForRole(profile.role));
    } catch {
      // Error surfaced via AuthContext
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignup() {
    clearError();
    if (role === "office" && officeName.trim().length < 2) {
      return;
    }
    setSubmitting(true);
    try {
      const profile = await loginWithGoogle(
        role,
        role === "office"
          ? {
              name: officeName,
              licenseNumber,
              district: officeDistrict,
              address: officeAddress,
              phone,
              whatsapp: phone,
              bio: officeBio,
            }
          : undefined
      );
      router.push(getDashboardPathForRole(profile.role));
    } catch {
      // Error surfaced via AuthContext
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 pb-24">
      <div className="mb-6 flex flex-col items-center text-center space-y-2">
        <MulkLogo size="lg" />
        <h1 className="text-2xl font-bold text-ink">إنشاء حساب في منصة مُلك</h1>
        <p className="text-sm text-ink-secondary">
          اختر نوع الحساب المناسب لنشاطك في عقارات كربلاء المقدسة
        </p>
      </div>

      <Card className="space-y-6">
        {!firebaseReady ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            {process.env.NODE_ENV === "production"
              ? "خدمة إنشاء الحساب غير متاحة مؤقتاً ريثما تكتمل تهيئة المصادقة."
              : "تنبيه تهيئة: مفاتيح Firebase للواجهة الأمامية غير مضافة في .env.local بعد."}
          </div>
        ) : null}

        {/* Account Role Selector */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-ink-secondary">
            نوع الحساب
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
                الاسم الكامل
              </label>
              <Input
                type="text"
                required
                placeholder="مثال: حسين علي الموسوي"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                رقم الهاتف (معلومة اتصال فقط — بدون OTP)
              </label>
              <Input
                type="tel"
                dir="ltr"
                placeholder="077XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                البريد الإلكتروني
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
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                كلمة المرور
              </label>
              <Input
                type="password"
                required
                minLength={6}
                dir="ltr"
                placeholder="6 أحرف على الأقل"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {role === "office" ? (
            <div className="space-y-4 rounded-2xl border border-gold/25 bg-gold-soft/30 p-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-ink">
                  بيانات المكتب العقاري (حساب واحد لكل مكتب)
                </h2>
                <p className="text-xs text-ink-secondary">
                  يخضع تفعيل المكتب العقاري لموافقة المدير العام قبل ظهوره في
                  الدليل العام أو نشر العقارات.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                    اسم المكتب العقاري *
                  </label>
                  <Input
                    type="text"
                    required
                    placeholder="مثال: مكتب أعيان كربلاء للعقارات"
                    value={officeName}
                    onChange={(e) => setOfficeName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                    رقم الإجازة العقارية (إن وجد)
                  </label>
                  <Input
                    type="text"
                    dir="ltr"
                    placeholder="KRB-XXXX"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                    المنطقة في كربلاء
                  </label>
                  <Select
                    value={officeDistrict}
                    onChange={(e) => setOfficeDistrict(e.target.value)}
                  >
                    {KARBALA_DISTRICTS.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                    العنوان التفصيلي
                  </label>
                  <Input
                    type="text"
                    placeholder="الشارع الرئيسي / قرب..."
                    value={officeAddress}
                    onChange={(e) => setOfficeAddress(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  نبذة مختصرة عن المكتب
                </label>
                <Textarea
                  placeholder="خبرة المكتب ومجالات العمل في كربلاء المقدسة..."
                  value={officeBio}
                  onChange={(e) => setOfficeBio(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="flex items-start gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              type="submit"
              variant="primary"
              disabled={submitting || !firebaseReady}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>إنشاء الحساب بالبريد</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={
                submitting ||
                !firebaseReady ||
                (role === "office" && officeName.trim().length < 2)
              }
              onClick={handleGoogleSignup}
            >
              <span>التسجيل السريع عبر Google</span>
            </Button>
          </div>
        </form>

        <p className="border-t border-line pt-4 text-center text-xs text-ink-secondary">
          لديك حساب بالفعل؟{" "}
          <Link
            href="/auth/login"
            className="font-semibold text-gold hover:underline"
          >
            سجّل الدخول
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-12">
          <div className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
        </div>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}
