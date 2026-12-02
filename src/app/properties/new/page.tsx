"use client";

import Link from "next/link";
import { Building2, PlusCircle } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { PropertyWizard } from "@/components/properties/property-wizard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NewPropertyPage() {
  const { loading, profile } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 pb-24">
        <div className="h-80 animate-pulse rounded-3xl bg-surface-muted" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 pb-24">
        <Card className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-soft text-gold">
            <PlusCircle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-ink">أضف عقارك في مُلك</h1>
          <p className="text-sm text-ink-secondary">
            سجّل الدخول بحساب مالك عقار أو مكتب عقاري لإضافة إعلان جديد في كربلاء المقدسة.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/auth/login">
              <Button variant="primary">تسجيل الدخول</Button>
            </Link>
            <Link href="/auth/register?role=owner">
              <Button variant="secondary">حساب مالك جديد</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (!["owner", "office", "super_admin"].includes(profile.role)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 pb-24">
        <Card className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-soft text-gold">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-ink">
            إضافة العقارات مخصصة للملاك والمكاتب
          </h1>
          <p className="text-sm text-ink-secondary">
            حسابك الحالي مسجل كزبون؛ يمكنك تصفح العقارات أو تسجيل طلب شراء/إيجار في «اطلب عقاراً».
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/request-property">
              <Button variant="primary">اطلب عقاراً</Button>
            </Link>
            <Link href="/properties">
              <Button variant="secondary">تصفح العقارات</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (profile.role === "office" && profile.accountStatus !== "active") {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 pb-24">
        <Card className="space-y-3 text-center">
          <h1 className="text-xl font-bold text-ink">
            حساب المكتب قيد المراجعة
          </h1>
          <p className="text-sm text-ink-secondary">
            بمجرد اعتماد مكتبك من المدير العام، ستتمكن من نشر عقاراتك مباشرة.
          </p>
          <Link href="/dashboard/office">
            <Button variant="secondary">العودة إلى لوحة المكتب</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 pb-24 md:pb-14 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">
          إضافة إعلان عقاري جديد
        </h1>
        <p className="text-sm text-ink-secondary">
          أكمل الخطوات التالية لإضافة عقارك في كربلاء المقدسة مع رفع الصور عبر Cloudinary.
        </p>
      </div>

      <PropertyWizard profile={profile} />
    </div>
  );
}
