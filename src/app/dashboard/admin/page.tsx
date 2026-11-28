"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Loader2,
  RefreshCw,
  Settings,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { formatArabicDate, formatPriceIqd } from "@/lib/utils";
import type {
  AdPackageConfig,
  AuditLogEntry,
  IntegrationReadiness,
  PlatformSettings,
  PropertyListing,
  RealEstateOffice,
  UserProfile,
} from "@/types/domain";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/dashboard/role-gate";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";

interface AdminOverviewResponse {
  integrations: IntegrationReadiness;
  pendingOffices: RealEstateOffice[];
  pendingProperties: PropertyListing[];
  auditLogs: AuditLogEntry[];
  settings: PlatformSettings;
}

function AdminDashboardContent({ profile }: { profile: UserProfile }) {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Editable package fee state
  const [basicFee, setBasicFee] = useState("10000");
  const [photoFee, setPhotoFee] = useState("25000");
  const [reminderDays, setReminderDays] = useState("30");

  const fetchOverviewData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = (await res.json()) as AdminOverviewResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "تعذر تحميل بيانات لوحة المدير العام.");
      }
      setData(json);
      const basic = json.settings.packages.find((p) => p.code === "basic_listing");
      const photo = json.settings.packages.find(
        (p) => p.code === "listing_with_photo"
      );
      if (basic) setBasicFee(String(basic.priceIqd));
      if (photo) setPhotoFee(String(photo.priceIqd));
      setReminderDays(String(json.settings.availabilityReminderDays ?? 30));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchOverviewData();
  }, [fetchOverviewData]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as AdminOverviewResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error || "تعذر تحميل بيانات لوحة المدير العام.");
        }
        return json;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        const basic = json.settings.packages.find(
          (p) => p.code === "basic_listing"
        );
        const photo = json.settings.packages.find(
          (p) => p.code === "listing_with_photo"
        );
        if (basic) setBasicFee(String(basic.priceIqd));
        if (photo) setPhotoFee(String(photo.priceIqd));
        setReminderDays(String(json.settings.availabilityReminderDays ?? 30));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "خطأ غير متوقع.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleOfficeDecision(
    officeId: string,
    status: "active" | "rejected"
  ) {
    setActionBusy(officeId);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/offices/${officeId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "فشل تنفيذ القرار.");
      setNotice("تم تحديث حالة المكتب وتسجيل العملية في سجل التدقيق.");
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل تحديث حالة المكتب.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handlePropertyModeration(
    propertyId: string,
    moderationStatus: "approved" | "rejected" | "changes_requested"
  ) {
    setActionBusy(propertyId);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/properties/${propertyId}/moderate`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moderationStatus }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "فشل تنفيذ المراجعة.");
      setNotice("تم اعتماد قرار المراجعة وتسجيله في سجل التدقيق.");
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل مراجعة الإعلان.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    setActionBusy("settings");
    setNotice(null);
    setError(null);

    try {
      const updatedPackages: AdPackageConfig[] = data.settings.packages.map(
        (pkg) => ({
          ...pkg,
          priceIqd:
            pkg.code === "basic_listing"
              ? Number(basicFee) || 10000
              : Number(photoFee) || 25000,
        })
      );

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packages: updatedPackages,
          availabilityReminderDays: Number(reminderDays) || 30,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر حفظ الإعدادات.");
      setNotice("تم حفظ أسعار الباقات وفترة التذكير بنجاح.");
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل حفظ الإعدادات.");
    } finally {
      setActionBusy(null);
    }
  }

  return (
    <DashboardShell
      title={`لوحة المدير العام — ${profile.displayName}`}
      subtitle="إشراف مركزي عبر خادم Firebase Admin SDK على اعتماد المكاتب، مراجعة الإعلانات، الباقات، وسجل التدقيق."
      actions={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={loadOverview}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث البيانات</span>
        </Button>
      }
    >
      {error ? (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* Integration Status Panel (Honest Env Check) */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-gold" />
          <h2 className="text-base font-bold text-ink">
            جاهزية الربط والخدمات الخارجية
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Firebase Client (Auth/DB)",
              ok: data?.integrations.firebaseClient ?? false,
            },
            {
              label: "Firebase Admin SDK (خادم)",
              ok: data?.integrations.firebaseAdmin ?? false,
            },
            {
              label: "Firebase Cloud Messaging",
              ok: data?.integrations.fcm ?? false,
            },
            {
              label: "Cloudinary (توقيع الرفع)",
              ok: data?.integrations.cloudinary ?? false,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between rounded-2xl border border-line bg-surface-muted/50 px-3.5 py-2.5"
            >
              <span className="text-xs font-medium text-ink">{item.label}</span>
              <Badge tone={item.ok ? "success" : "warning"}>
                {item.ok ? "مهيأ" : "غير مهيأ"}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      {/* Pending Offices Queue */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-gold" />
          <h2 className="text-lg font-bold text-ink">
            طلبات تفعيل المكاتب العقارية
          </h2>
        </div>

        {loading && !data ? (
          <div className="h-32 animate-pulse rounded-3xl bg-surface-muted" />
        ) : !data || data.pendingOffices.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="لا توجد طلبات مكاتب بانتظار الموافقة"
            description="عند تسجيل أي مكتب عقاري جديد في كربلاء سيظهر هنا للاعتماد أو الرفض."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.pendingOffices.map((office) => (
              <Card key={office.id} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-ink">{office.name}</h3>
                  <Badge tone="warning">قيد المراجعة</Badge>
                </div>
                <p className="text-xs text-ink-secondary">
                  {office.district} · هاتف: {office.phone || "غير مسجل"} · إجازة:{" "}
                  {office.licenseNumber || "غير مسجلة"}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={actionBusy === office.id}
                    onClick={() => handleOfficeDecision(office.id, "active")}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>اعتماد وتفعيل المكتب</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={actionBusy === office.id}
                    onClick={() => handleOfficeDecision(office.id, "rejected")}
                  >
                    <XCircle className="h-4 w-4" />
                    <span>رفض</span>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Pending Properties Queue */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-gold" />
          <h2 className="text-lg font-bold text-ink">
            مراجعة الإعلانات العقارية قبل النشر
          </h2>
        </div>

        {!data || data.pendingProperties.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-6 w-6" />}
            title="لا توجد إعلانات بانتظار المراجعة"
            description="تصل هنا جميع الإعلانات المرسلة من أصحاب العقارات والمكاتب للموافقة قبل النشر."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.pendingProperties.map((prop) => (
              <Card key={prop.id} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-ink">{prop.title}</h3>
                  <span className="text-sm font-bold text-gold tabular-nums">
                    {formatPriceIqd(prop.priceIqd)}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary">
                  {prop.district} · مسار المتابعة:{" "}
                  {prop.managedByAdmin ? "تحت إشراف الإدارة" : prop.officeName}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={actionBusy === prop.id}
                    onClick={() => handlePropertyModeration(prop.id, "approved")}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>نشر واعتماد</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={actionBusy === prop.id}
                    onClick={() =>
                      handlePropertyModeration(prop.id, "changes_requested")
                    }
                  >
                    <span>طلب تعديل</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={actionBusy === prop.id}
                    onClick={() => handlePropertyModeration(prop.id, "rejected")}
                  >
                    <span>رفض</span>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Editable Packages & Gateways */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-gold" />
            <h2 className="text-base font-bold text-ink">
              إعدادات الباقات والتذكير الدوري
            </h2>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  باقة الإعلان القياسية (د.ع)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={basicFee}
                  onChange={(e) => setBasicFee(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  الإعلان + التصوير الاحترافي (د.ع)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={photoFee}
                  onChange={(e) => setPhotoFee(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                فترة التذكير بتأكيد توفر العقار (بالأيام)
              </label>
              <Input
                type="number"
                min={7}
                max={180}
                value={reminderDays}
                onChange={(e) => setReminderDays(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-surface-muted/70 px-3.5 py-2.5 text-xs text-ink-secondary">
              <CreditCard className="h-4 w-4 text-gold shrink-0" />
              <span>
                الدفع الإلكتروني مقفل أمنياً حتى يتم ربط بوابة دفع موثقة؛
                الدفع اليدوي مفعّل.
              </span>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={actionBusy === "settings"}
            >
              {actionBusy === "settings" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span>حفظ الإعدادات</span>
              )}
            </Button>
          </form>
        </Card>

        {/* Audit Logs */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-gold" />
            <h2 className="text-base font-bold text-ink">
              سجل التدقيق الإداري (Audit Logs)
            </h2>
          </div>

          {!data || data.auditLogs.length === 0 ? (
            <p className="text-xs text-ink-secondary">
              لا توجد عمليات مسجلة بعد. تسجّل هنا تلقائياً كل عمليات الاعتماد
              والرفض وتعديل الإعدادات.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pl-1">
              {data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-line bg-surface-muted/40 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] text-ink-muted">
                    <span className="font-mono">{log.action}</span>
                    <span>{formatArabicDate(log.createdAt)}</span>
                  </div>
                  <p className="text-xs font-medium text-ink">{log.summary}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <FcmPermissionCard />
    </DashboardShell>
  );
}

export default function AdminDashboardPage() {
  return (
    <RoleGate allowedRoles={["super_admin"]}>
      {(profile) => <AdminDashboardContent profile={profile} />}
    </RoleGate>
  );
}
