"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, MailWarning, ShieldAlert } from "lucide-react";
import {
  ACCOUNT_STATUS_LABELS_AR,
  ROLE_LABELS_AR,
} from "@/lib/auth/roles";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface DashboardShellProps {
  title: string;
  subtitle: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  actions,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const { profile, firebaseUser, resendVerificationEmail, logout } = useAuth();

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {profile ? (
              <>
                <Badge tone="gold">{ROLE_LABELS_AR[profile.role]}</Badge>
                <Badge
                  tone={
                    profile.accountStatus === "active"
                      ? "success"
                      : profile.accountStatus === "pending_approval"
                        ? "warning"
                        : "danger"
                  }
                >
                  {ACCOUNT_STATUS_LABELS_AR[profile.accountStatus]}
                </Badge>
              </>
            ) : null}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">{title}</h1>
          <p className="text-sm text-ink-secondary">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <Button type="button" variant="secondary" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            <span>تسجيل الخروج</span>
          </Button>
        </div>
      </div>

      {firebaseUser && !firebaseUser.emailVerified ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-sm font-semibold text-ink">
                  يرجى تأكيد بريدك الإلكتروني
                </p>
                <p className="text-xs text-ink-secondary">
                  تم إرسال رابط تحقق إلى {firebaseUser.email}. تحقق من صندوق
                  الوارد أو البريد غير المرغوب فيه.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => resendVerificationEmail()}
              >
                إعادة إرسال الرابط
              </Button>
              <Link href="/auth/verify-email">
                <Button type="button" size="sm" variant="primary">
                  حالة التحقق
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      ) : null}

      {profile?.accountStatus === "pending_approval" ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                الحساب بانتظار موافقة المدير العام
              </p>
              <p className="text-xs leading-relaxed text-ink-secondary">
                يمكنك الاطلاع على لوحة مكتبك وتجهيز ملفه التعريفي، ولن يتم نشر
                العقارات أو الصفحة العامة للمكتب إلا بعد تفعيل الحساب من قبل إدارة
                مُلك.
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {children}
    </div>
  );
}
