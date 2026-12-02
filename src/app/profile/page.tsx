"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { doc, updateDoc } from "firebase/firestore";
import {
  CheckCircle2,
  FileText,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  PhoneCall,
  ShieldCheck,
  Sun,
  UserCircle2,
} from "lucide-react";
import { getDashboardPathForRole, ROLE_LABELS_AR } from "@/lib/auth/roles";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { useAuth } from "@/components/providers/auth-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";

export default function ProfilePage() {
  const { profile, firebaseUser, refreshProfile, logout } = useAuth();
  const { preference, setTheme } = useTheme();
  const [displayNameDraft, setDisplayNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [legalTab, setLegalTab] = useState<"terms" | "privacy" | "contact">(
    "terms"
  );

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const db = getFirebaseDb();
    if (!db) return;

    const nextName = (displayNameDraft ?? profile.displayName).trim();
    const nextPhone = (phoneDraft ?? profile.phone).trim();

    setSaving(true);
    setSavedMessage(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.USERS, profile.uid), {
        displayName: nextName || profile.displayName,
        phone: nextPhone,
        updatedAt: new Date().toISOString(),
      });
      await refreshProfile();
      setDisplayNameDraft(null);
      setPhoneDraft(null);
      setSavedMessage("تم تحديث بيانات التواصل بنجاح.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-14">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">
          الملف الشخصي والإعدادات
        </h1>
        <p className="text-sm text-ink-secondary">
          تفضيلات المظهر، معلومات التواصل، وإدارة إشعارات مُلك.
        </p>
      </div>

      {/* Theme Preferences */}
      <Card className="space-y-4">
        <h2 className="text-base font-bold text-ink">المظهر (الفاتح / الداكن)</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={preference === "light" ? "primary" : "secondary"}
            onClick={() => setTheme("light")}
          >
            <Sun className="h-4 w-4" />
            <span>الوضع الفاتح</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={preference === "dark" ? "primary" : "secondary"}
            onClick={() => setTheme("dark")}
          >
            <Moon className="h-4 w-4" />
            <span>الوضع الداكن</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={preference === "system" ? "primary" : "secondary"}
            onClick={() => setTheme("system")}
          >
            <span>تلقائي حسب الجهاز</span>
          </Button>
        </div>
      </Card>

      {profile ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <UserCircle2 className="h-5 w-5 text-gold" />
              <h2 className="text-base font-bold text-ink">بيانات الحساب</h2>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="gold">{ROLE_LABELS_AR[profile.role]}</Badge>
              <Badge
                tone={firebaseUser?.emailVerified ? "success" : "warning"}
              >
                {firebaseUser?.emailVerified ? "بريد موثق" : "بريد غير موثق"}
              </Badge>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  الاسم المعروض
                </label>
                <Input
                  type="text"
                  value={displayNameDraft ?? profile.displayName}
                  onChange={(e) => setDisplayNameDraft(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  رقم الهاتف (للتواصل فقط — بدون OTP)
                </label>
                <Input
                  type="tel"
                  dir="ltr"
                  placeholder="077XXXXXXXX"
                  value={phoneDraft ?? profile.phone}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                />
              </div>
            </div>

            {savedMessage ? (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>{savedMessage}</span>
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>حفظ التغييرات</span>
                )}
              </Button>
              <Link href={getDashboardPathForRole(profile.role)}>
                <Button type="button" variant="secondary" size="sm">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>
                    {profile.role === "super_admin"
                      ? "لوحة المدير العام"
                      : "لوحة التحكم"}
                  </span>
                </Button>
              </Link>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => void logout()}
              >
                <LogOut className="h-4 w-4" />
                <span>تسجيل الخروج</span>
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">أنت تتصفح كزائر</h2>
            <p className="text-xs text-ink-secondary">
              سجّل الدخول لتعديل ملفك الشخصي وحفظ المفضلة والطلبات.
            </p>
          </div>
          <Link href="/auth/login">
            <Button variant="primary" size="sm">
              تسجيل الدخول
            </Button>
          </Link>
        </Card>
      )}

      <FcmPermissionCard />

      {/* Legal, Privacy & Support (replaces traditional footer) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-gold" />
            <h2 className="text-base font-bold text-ink">
              السياسات والشروط والتواصل
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "terms", label: "الشروط والأحكام", icon: FileText },
                { key: "privacy", label: "سياسة الخصوصية", icon: ShieldCheck },
                { key: "contact", label: "التواصل والدعم", icon: PhoneCall },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.key}
                type="button"
                size="sm"
                variant={legalTab === tab.key ? "primary" : "secondary"}
                onClick={() => setLegalTab(tab.key)}
              >
                <tab.icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </Button>
            ))}
          </div>
        </div>

        {legalTab === "terms" ? (
          <div className="space-y-2 rounded-2xl bg-surface-muted/60 p-4 text-xs leading-relaxed text-ink-secondary">
            <p className="font-semibold text-ink">شروط استخدام منصة مُلك</p>
            <p>
              تخضع جميع الإعلانات العقارية في منصة مُلك | عقارات كربلاء المقدسة
              للمراجعة قبل النشر. يلتزم المعلن بصحة السعر والمساحة والموقع
              والسند، كما تُدار إعلانات الملاك الأفراد عبر فريق مُلك لضمان
              موثوقية المعاينات والصفقات.
            </p>
          </div>
        ) : legalTab === "privacy" ? (
          <div className="space-y-2 rounded-2xl bg-surface-muted/60 p-4 text-xs leading-relaxed text-ink-secondary">
            <p className="font-semibold text-ink">سياسة الخصوصية</p>
            <p>
              تُستخدم بيانات الحساب ورقم الهاتف للتواصل بشأن العقارات والمعاينات
              والإشعارات داخل المنصة فقط، ولا تُشارك مع أطراف خارجية غير معنية
              بالصفقة. الجلسات محمية بملفات تعريف ارتباط مشفرة (`HttpOnly`).
            </p>
          </div>
        ) : (
          <div className="space-y-2 rounded-2xl bg-surface-muted/60 p-4 text-xs leading-relaxed text-ink-secondary">
            <p className="font-semibold text-ink">تواصل مع إدارة مُلك — كربلاء المقدسة</p>
            <p>
              للاستفسارات التجارية، اعتماد المكاتب العقارية، أو طلبات التصوير
              الاحترافي، يمكنك فتح محادثة مباشرة مع الإدارة من قسم المحادثات أو
              مراجعة الباقات المتاحة.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link href="/conversations">
                <Button size="sm" variant="secondary">
                  مراسلة الإدارة
                </Button>
              </Link>
              <Link href="/packages">
                <Button size="sm" variant="ghost">
                  الباقات والتصوير
                </Button>
              </Link>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
