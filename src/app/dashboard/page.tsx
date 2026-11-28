"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { getDashboardPathForRole } from "@/lib/auth/roles";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function DashboardRedirectPage() {
  const router = useRouter();
  const { loading, profile } = useAuth();

  useEffect(() => {
    if (!loading && profile) {
      router.replace(getDashboardPathForRole(profile.role));
    }
  }, [loading, profile, router]);

  if (loading || profile) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center space-y-3">
        <Loader2 className="h-7 w-7 animate-spin text-gold" />
        <p className="text-sm text-ink-secondary">
          جاري توجيهك إلى لوحة التحكم المناسبة لصلاحياتك...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="text-center space-y-4">
        <h1 className="text-xl font-bold text-ink">لوحة التحكم</h1>
        <p className="text-sm text-ink-secondary">
          سجّل دخولك للوصول إلى لوحة الزبون أو صاحب العقار أو المكتب العقاري أو
          الإدارة العامة.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/auth/login">
            <Button variant="primary">
              <LogIn className="h-4 w-4" />
              <span>تسجيل الدخول</span>
            </Button>
          </Link>
          <Link href="/auth/register">
            <Button variant="secondary">إنشاء حساب</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
