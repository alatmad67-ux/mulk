"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  Bell,
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  Edit3,
  Loader2,
  Megaphone,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import {
  AVAILABILITY_LABELS_AR,
  KARBALA_DISTRICTS,
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { ROLE_LABELS_AR } from "@/lib/auth/roles";
import { toSafeArabicError } from "@/lib/errors";
import { cn, formatArabicDate, formatPriceIqd } from "@/lib/utils";
import type {
  AdPackageConfig,
  AuditLogEntry,
  AvailabilityStatus,
  CommissionRecord,
  Conversation,
  IntegrationReadiness,
  PaymentRecord,
  PhotographyBooking,
  PlatformSettings,
  PropertyListing,
  PropertyRequest,
  RealEstateOffice,
  UserProfile,
  ViewingAppointment,
} from "@/types/domain";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/dashboard/role-gate";
import { PromoCampaignsPanel } from "@/components/admin/promo-campaigns-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";
import {
  AvailabilityPill,
  ModerationPill,
  OfficeStatusPill,
} from "@/components/ui/status-pill";

interface AdminOverviewResponse {
  integrations: IntegrationReadiness;
  stats: {
    totalProperties: number;
    approvedProperties: number;
    pendingProperties: number;
    soldOrRentedCount: number;
    totalUsers: number;
    totalOffices: number;
    activeOffices: number;
    pendingOffices: number;
    openRequests: number;
    pendingViewings: number;
    pendingPayments: number;
    totalPaidIqd: number;
  };
  properties: PropertyListing[];
  users: UserProfile[];
  offices: RealEstateOffice[];
  pendingOffices: RealEstateOffice[];
  pendingProperties: PropertyListing[];
  requests: PropertyRequest[];
  viewings: ViewingAppointment[];
  payments: PaymentRecord[];
  photographyBookings: PhotographyBooking[];
  commissions: CommissionRecord[];
  conversations: Conversation[];
  auditLogs: AuditLogEntry[];
  settings: PlatformSettings;
}

type AdminTab =
  | "overview"
  | "properties"
  | "users_offices"
  | "operations"
  | "comms"
  | "promo"
  | "finance";

const TABS: Array<{ key: AdminTab; label: string; icon: typeof ShieldCheck }> = [
  { key: "overview", label: "المراجعة والمؤشرات", icon: ShieldCheck },
  { key: "properties", label: "العقارات", icon: Building2 },
  { key: "users_offices", label: "المستخدمون والمكاتب", icon: Users },
  { key: "operations", label: "الطلبات والمعاينات", icon: CalendarClock },
  { key: "comms", label: "المحادثات والإشعارات", icon: MessageSquare },
  { key: "promo", label: "الإشعارات الترويجية", icon: Megaphone },
  { key: "finance", label: "المالية والإعدادات", icon: Settings },
];

function AdminDashboardContent({ profile }: { profile: UserProfile }) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [propSearch, setPropSearch] = useState("");

  // Settings form
  const [basicFee, setBasicFee] = useState("10000");
  const [photoFee, setPhotoFee] = useState("25000");
  const [reminderDays, setReminderDays] = useState("30");

  // Broadcast notification form
  const [notifRole, setNotifRole] = useState("all");
  const [notifTitle, setNotifTitle] = useState("");
  const [notifBody, setNotifBody] = useState("");

  // Manual payment form
  const [payTargetId, setPayTargetId] = useState("");
  const [payAmount, setPayAmount] = useState("10000");
  const [payRef, setPayRef] = useState("");

  // User role management state
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [nextUserRole, setNextUserRole] = useState<"customer" | "owner" | "office">("customer");
  const [officeNameDraft, setOfficeNameDraft] = useState("");
  const [officeDistrictDraft, setOfficeDistrictDraft] = useState<string>(KARBALA_DISTRICTS[0]);
  const [officeLicenseDraft, setOfficeLicenseDraft] = useState("");
  const [officeAddressDraft, setOfficeAddressDraft] = useState("");
  const [confirmRoleOpen, setConfirmRoleOpen] = useState(false);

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
      setError(toSafeArabicError(err, "تعذر تحميل بيانات لوحة المدير العام."));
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
        if (!active) return;
        setData(json);
        const basic = json.settings.packages.find((p) => p.code === "basic_listing");
        const photo = json.settings.packages.find(
          (p) => p.code === "listing_with_photo"
        );
        if (basic) setBasicFee(String(basic.priceIqd));
        if (photo) setPhotoFee(String(photo.priceIqd));
        setReminderDays(String(json.settings.availabilityReminderDays ?? 30));
      })
      .catch((err) => {
        if (active) {
          setError(toSafeArabicError(err, "تعذر تحميل بيانات لوحة المدير العام."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function runAction(
    busyKey: string,
    url: string,
    method: "PATCH" | "POST" | "DELETE",
    body?: Record<string, unknown>,
    successMsg?: string
  ) {
    setActionBusy(busyKey);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر تنفيذ العملية.");
      if (successMsg) setNotice(successMsg);
      await fetchOverviewData();
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تنفيذ العملية."));
    } finally {
      setActionBusy(null);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    const updatedPackages: AdPackageConfig[] = data.settings.packages.map((pkg) => {
      if (pkg.code === "basic_listing") {
        return { ...pkg, priceIqd: Number(basicFee) || 10000 };
      }
      if (pkg.code === "listing_with_photo") {
        return { ...pkg, priceIqd: Number(photoFee) || 25000 };
      }
      return pkg;
    });

    await runAction(
      "settings",
      "/api/admin/settings",
      "PATCH",
      {
        packages: updatedPackages,
        availabilityReminderDays: Number(reminderDays) || 30,
      },
      "تم حفظ إعدادات الباقات والتذكير الدوري."
    );
  }

  async function handleSendNotification(e: FormEvent) {
    e.preventDefault();
    await runAction(
      "broadcast",
      "/api/admin/notifications",
      "POST",
      { targetRole: notifRole, title: notifTitle, body: notifBody },
      "تم إرسال الإشعار بنجاح."
    );
    setNotifTitle("");
    setNotifBody("");
  }

  async function handleCreatePayment(e: FormEvent) {
    e.preventDefault();
    await runAction(
      "create-pay",
      "/api/admin/payments",
      "POST",
      {
        targetId: payTargetId,
        amountIqd: Number(payAmount) || 0,
        referenceNumber: payRef,
        status: "paid",
      },
      "تم تسجيل الدفعة اليدوية وتأكيدها."
    );
    setPayTargetId("");
    setPayRef("");
  }

  const filteredProperties = (data?.properties ?? []).filter((p) => {
    if (!propSearch.trim()) return true;
    const q = propSearch.trim().toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      p.district.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardShell
      title="لوحة المدير العام (Super Admin)"
      subtitle={`مرحباً ${profile.displayName} — إدارة المنصة الكاملة: العقارات، المكاتب، المستخدمين، الطلبات، المعاينات، والمالية.`}
      actions={
        <div className="flex flex-wrap gap-2">
          <Link href="/properties/new">
            <Button variant="gold" size="sm">
              <PlusCircle className="h-4 w-4" />
              <span>إضافة عقار مباشر</span>
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadOverview()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
        </div>
      }
    >
      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer",
                active
                  ? "border-gold bg-gold-soft text-ink"
                  : "border-line bg-surface text-ink-secondary hover:text-ink"
              )}
            >
              <Icon className="h-4 w-4 text-gold" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="rounded-2xl bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-2xl bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-3xl bg-surface-muted"
            />
          ))}
        </div>
      ) : data ? (
        <>
          {/* TAB 1: OVERVIEW & MODERATION */}
          {tab === "overview" ? (
            <div className="space-y-6">
              <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
                <Card className="space-y-1">
                  <p className="text-xs text-ink-muted">العقارات المنشورة / الكل</p>
                  <p className="text-2xl font-bold text-ink tabular-nums">
                    {data.stats.approvedProperties} / {data.stats.totalProperties}
                  </p>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    {data.stats.pendingProperties} بانتظار المراجعة
                  </p>
                </Card>

                <Card className="space-y-1">
                  <p className="text-xs text-ink-muted">المكاتب المعتمدة / الكل</p>
                  <p className="text-2xl font-bold text-ink tabular-nums">
                    {data.stats.activeOffices} / {data.stats.totalOffices}
                  </p>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    {data.stats.pendingOffices} طلب اعتماد
                  </p>
                </Card>

                <Card className="space-y-1">
                  <p className="text-xs text-ink-muted">المستخدمون / الصفقات</p>
                  <p className="text-2xl font-bold text-ink tabular-nums">
                    {data.stats.totalUsers} / {data.stats.soldOrRentedCount}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    {data.stats.openRequests} طلبات شراء/إيجار مفتوحة
                  </p>
                </Card>

                <Card className="space-y-1">
                  <p className="text-xs text-ink-muted">المدفوعات المؤكدة</p>
                  <p className="text-xl font-bold text-gold tabular-nums">
                    {formatPriceIqd(data.stats.totalPaidIqd)}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    {data.stats.pendingViewings} معاينات بانتظار التأكيد
                  </p>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Pending Offices */}
                <Card className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-gold" />
                      <h2 className="text-base font-bold text-ink">
                        طلبات اعتماد المكاتب
                      </h2>
                    </div>
                    <Badge tone="warning">{data.pendingOffices.length}</Badge>
                  </div>

                  {data.pendingOffices.length === 0 ? (
                    <EmptyState
                      icon={<CheckCircle2 className="h-5 w-5" />}
                      title="لا توجد طلبات مكاتب معلقة"
                      description="جميع طلبات المكاتب العقارية تمت مراجعتها."
                    />
                  ) : (
                    <div className="space-y-3">
                      {data.pendingOffices.map((office) => (
                        <div
                          key={office.id}
                          className="rounded-2xl border border-line p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-ink">
                                {office.name}
                              </h3>
                              <p className="text-xs text-ink-secondary">
                                {office.district} · {office.phone}
                                {office.responsibleName ? ` · المسؤول: ${office.responsibleName}` : ""}
                              </p>
                              {office.address ? (
                                <p className="text-[11px] text-ink-muted">{office.address}</p>
                              ) : null}
                              {office.licenseNumber ? (
                                <p className="text-[11px] text-ink-muted" dir="ltr">
                                  License: {office.licenseNumber}
                                </p>
                              ) : null}
                              {office.bio ? (
                                <p className="text-xs text-ink-secondary line-clamp-2">
                                  {office.bio}
                                </p>
                              ) : null}
                              {(office.logoUrl || office.coverUrl) ? (
                                <div className="flex items-center gap-2 pt-1 text-[11px] text-emerald-700 dark:text-emerald-300">
                                  {office.logoUrl ? (
                                    <a
                                      href={office.logoUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="underline"
                                    >
                                      معاينة الشعار
                                    </a>
                                  ) : null}
                                  {office.coverUrl ? (
                                    <a
                                      href={office.coverUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="underline"
                                    >
                                      معاينة الغلاف
                                    </a>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                            <OfficeStatusPill status={office.status} />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={actionBusy === office.id}
                              onClick={() =>
                                void runAction(
                                  office.id,
                                  `/api/admin/offices/${office.id}/status`,
                                  "PATCH",
                                  { status: "active" },
                                  "تم اعتماد المكتب العقاري وتفعيل صلاحياته."
                                )
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>اعتماد</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={actionBusy === office.id}
                              onClick={() => {
                                const reason = window.prompt(
                                  "أدخل سبب رفض طلب المكتب (سيظهر لصاحب المكتب):"
                                );
                                if (!reason || !reason.trim()) return;
                                void runAction(
                                  office.id,
                                  `/api/admin/offices/${office.id}/status`,
                                  "PATCH",
                                  { status: "rejected", rejectionReason: reason.trim() },
                                  "تم رفض طلب المكتب وتسجيل السبب."
                                );
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>رفض</span>
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {/* Pending Properties */}
                <Card className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ClipboardCheck className="h-5 w-5 text-gold" />
                      <h2 className="text-base font-bold text-ink">
                        إعلانات بانتظار الموافقة
                      </h2>
                    </div>
                    <Badge tone="warning">{data.pendingProperties.length}</Badge>
                  </div>

                  {data.pendingProperties.length === 0 ? (
                    <EmptyState
                      icon={<CheckCircle2 className="h-5 w-5" />}
                      title="لا توجد إعلانات معلقة"
                      description="جميع الإعلانات المقدمة تمت مراجعتها."
                    />
                  ) : (
                    <div className="space-y-3">
                      {data.pendingProperties.map((prop) => (
                        <div
                          key={prop.id}
                          className="rounded-2xl border border-line p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-ink">
                                {prop.title}
                              </h3>
                              <p className="text-xs text-ink-secondary">
                                {prop.district} · {PROPERTY_TYPE_LABELS[prop.propertyType]} ·{" "}
                                {formatPriceIqd(prop.priceIqd)}
                              </p>
                            </div>
                            <ModerationPill status={prop.moderationStatus} />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={actionBusy === prop.id}
                              onClick={() =>
                                void runAction(
                                  prop.id,
                                  `/api/admin/properties/${prop.id}/moderate`,
                                  "PATCH",
                                  { moderationStatus: "approved" },
                                  "تمت الموافقة ونشر العقار."
                                )
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>نشر</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="gold"
                              disabled={actionBusy === prop.id}
                              onClick={() =>
                                void runAction(
                                  prop.id,
                                  `/api/admin/properties/${prop.id}/moderate`,
                                  "PATCH",
                                  { moderationStatus: "approved", isFeatured: true },
                                  "تم النشر والتمييز."
                                )
                              }
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>نشر + تمييز</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={actionBusy === prop.id}
                              onClick={() => {
                                const reason = window.prompt("سبب الرفض (اختياري):") ?? "";
                                void runAction(
                                  prop.id,
                                  `/api/admin/properties/${prop.id}/moderate`,
                                  "PATCH",
                                  {
                                    moderationStatus: "rejected",
                                    moderationNotes: reason,
                                  },
                                  "تم رفض الإعلان."
                                );
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>رفض</span>
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          ) : null}

          {/* TAB 2: ALL PROPERTIES CRUD */}
          {tab === "properties" ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-ink">
                  جميع العقارات ({filteredProperties.length})
                </h2>
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="ابحث بالعنوان أو المنطقة..."
                    value={propSearch}
                    onChange={(e) => setPropSearch(e.target.value)}
                    className="w-56"
                  />
                  <Link href="/properties/new">
                    <Button size="sm" variant="primary">
                      <PlusCircle className="h-4 w-4" />
                      <span>جديد</span>
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="space-y-3">
                {filteredProperties.map((prop) => (
                  <div
                    key={prop.id}
                    className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/properties/${prop.id}`}
                          className="text-sm font-bold text-ink hover:text-gold"
                        >
                          {prop.title}
                        </Link>
                        <ModerationPill status={prop.moderationStatus} />
                        <AvailabilityPill status={prop.availabilityStatus} />
                        {prop.isFeatured ? <Badge tone="gold">مميز</Badge> : null}
                      </div>
                      <p className="text-xs text-ink-secondary">
                        {prop.district} · {PROPERTY_PURPOSE_LABELS[prop.purpose]} ·{" "}
                        {formatPriceIqd(prop.priceIqd)} · {prop.viewsCount} مشاهدة
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={prop.availabilityStatus}
                        onChange={(e) =>
                          void runAction(
                            `avail-${prop.id}`,
                            `/api/properties/${prop.id}`,
                            "PATCH",
                            { availabilityStatus: e.target.value as AvailabilityStatus },
                            "تم تحديث حالة التوفر."
                          )
                        }
                        className="h-9 w-32 text-xs"
                      >
                        {Object.entries(AVAILABILITY_LABELS_AR).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </Select>

                      <Button
                        size="sm"
                        variant={prop.isFeatured ? "gold" : "secondary"}
                        onClick={() =>
                          void runAction(
                            `feat-${prop.id}`,
                            `/api/properties/${prop.id}`,
                            "PATCH",
                            { isFeatured: !prop.isFeatured },
                            "تم تحديث حالة التمييز."
                          )
                        }
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                      </Button>

                      <Link href={`/properties/${prop.id}/edit`}>
                        <Button size="sm" variant="secondary">
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                      </Link>

                      <Button
                        size="sm"
                        variant="danger"
                        disabled={actionBusy === `del-${prop.id}`}
                        onClick={() => {
                          if (window.confirm(`حذف العقار «${prop.title}» نهائياً؟`)) {
                            void runAction(
                              `del-${prop.id}`,
                              `/api/properties/${prop.id}`,
                              "DELETE",
                              undefined,
                              "تم حذف العقار."
                            );
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {/* TAB 3: USERS & OFFICES */}
          {tab === "users_offices" ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-4">
                <h2 className="text-base font-bold text-ink">
                  المستخدمون ({data.users.length})
                </h2>

                {editingUser ? (
                  <div className="rounded-2xl border border-gold/40 bg-gold-soft/30 p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-ink">
                        تعديل صلاحية: {editingUser.displayName} ({editingUser.email})
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUser(null);
                          setConfirmRoleOpen(false);
                        }}
                        className="text-ink-muted hover:text-ink cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-ink-secondary">
                          نوع الحساب الجديد
                        </label>
                        <Select
                          value={nextUserRole}
                          onChange={(e) => {
                            setNextUserRole(
                              e.target.value as "customer" | "owner" | "office"
                            );
                            setConfirmRoleOpen(false);
                          }}
                        >
                          <option value="customer">زبون (customer)</option>
                          <option value="owner">صاحب عقار (owner)</option>
                          <option value="office">مكتب عقاري (office)</option>
                        </Select>
                      </div>
                    </div>

                    {nextUserRole === "office" && !editingUser.officeId ? (
                      <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-line bg-surface p-3">
                        <Input
                          placeholder="اسم المكتب العقاري *"
                          value={officeNameDraft}
                          onChange={(e) => setOfficeNameDraft(e.target.value)}
                        />
                        <Select
                          value={officeDistrictDraft}
                          onChange={(e) => setOfficeDistrictDraft(e.target.value)}
                        >
                          {KARBALA_DISTRICTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </Select>
                        <Input
                          placeholder="رقم الإجازة العقارية (اختياري)"
                          value={officeLicenseDraft}
                          onChange={(e) => setOfficeLicenseDraft(e.target.value)}
                        />
                        <Input
                          placeholder="العنوان التفصيلي (اختياري)"
                          value={officeAddressDraft}
                          onChange={(e) => setOfficeAddressDraft(e.target.value)}
                        />
                      </div>
                    ) : null}

                    {!confirmRoleOpen ? (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setConfirmRoleOpen(true)}
                      >
                        مراجعة وتأكيد التغيير
                      </Button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-500/15 p-3">
                        <span className="font-semibold text-amber-800 dark:text-amber-300">
                          هل تؤكد تغيير صلاحية {editingUser.displayName} إلى{" "}
                          {ROLE_LABELS_AR[nextUserRole]}؟
                        </span>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={actionBusy === `role-${editingUser.uid}`}
                          onClick={async () => {
                            await runAction(
                              `role-${editingUser.uid}`,
                              `/api/admin/users/${editingUser.uid}`,
                              "PATCH",
                              {
                                role: nextUserRole,
                                ...(nextUserRole === "office" && !editingUser.officeId
                                  ? {
                                      officeDetails: {
                                        name: officeNameDraft,
                                        district: officeDistrictDraft,
                                        licenseNumber: officeLicenseDraft,
                                        address: officeAddressDraft,
                                      },
                                    }
                                  : {}),
                              },
                              `تم تغيير صلاحية ${editingUser.displayName} إلى ${ROLE_LABELS_AR[nextUserRole]}.`
                            );
                            setEditingUser(null);
                            setConfirmRoleOpen(false);
                          }}
                        >
                          تأكيد الحفظ
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmRoleOpen(false)}
                        >
                          تراجع
                        </Button>
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                  {data.users.map((u) => (
                    <div
                      key={u.uid}
                      className="flex flex-col gap-2 rounded-2xl border border-line p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-bold text-ink truncate">
                          {u.displayName}{" "}
                          <Badge tone={u.role === "super_admin" ? "gold" : "neutral"}>
                            {ROLE_LABELS_AR[u.role]}
                          </Badge>{" "}
                          <Badge tone={u.accountStatus === "active" ? "success" : "warning"}>
                            {u.accountStatus}
                          </Badge>
                        </p>
                        <p className="text-ink-muted truncate" dir="ltr">
                          {u.email} {u.phone ? `· ${u.phone}` : ""}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          تاريخ التسجيل: {formatArabicDate(u.createdAt)}
                        </p>
                      </div>
                      {u.role !== "super_admin" ? (
                        <div className="flex shrink-0 flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditingUser(u);
                              setNextUserRole(
                                u.role === "owner" || u.role === "office"
                                  ? u.role
                                  : "customer"
                              );
                              setOfficeNameDraft("");
                              setOfficeLicenseDraft("");
                              setOfficeAddressDraft("");
                              setConfirmRoleOpen(false);
                            }}
                          >
                            تغيير الصلاحية
                          </Button>
                          <Button
                            size="sm"
                            variant={u.accountStatus === "suspended" ? "primary" : "danger"}
                            onClick={() =>
                              void runAction(
                                `usr-${u.uid}`,
                                `/api/admin/users/${u.uid}`,
                                "PATCH",
                                {
                                  accountStatus:
                                    u.accountStatus === "suspended"
                                      ? "active"
                                      : "suspended",
                                },
                                "تم تحديث حالة المستخدم."
                              )
                            }
                          >
                            {u.accountStatus === "suspended" ? "تفعيل" : "إيقاف"}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-4">
                <h2 className="text-base font-bold text-ink">
                  المكاتب العقارية ({data.offices.length})
                </h2>
                <div className="space-y-3 max-h-[520px] overflow-y-auto">
                  {data.offices.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-2xl border border-line p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-ink">{o.name}</p>
                          <p className="text-ink-secondary">
                            {o.district} · {o.phone}
                          </p>
                          <p className="text-[11px] text-ink-muted" dir="ltr">
                            /o/{o.slug}
                          </p>
                          {o.rejectionReason ? (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400">
                              سبب الرفض/الإيقاف: {o.rejectionReason}
                            </p>
                          ) : null}
                        </div>
                        <OfficeStatusPill status={o.status} />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {o.status !== "active" ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              void runAction(
                                `off-${o.id}`,
                                `/api/admin/offices/${o.id}/status`,
                                "PATCH",
                                { status: "active" },
                                "تم تفعيل المكتب."
                              )
                            }
                          >
                            تفعيل
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              void runAction(
                                `off-${o.id}`,
                                `/api/admin/offices/${o.id}/status`,
                                "PATCH",
                                { status: "suspended" },
                                "تم إيقاف المكتب."
                              )
                            }
                          >
                            إيقاف
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const rate = window.prompt(
                              "نسبة العمولة المتفق عليها (%):",
                              String(o.commissionAgreement?.ratePercent ?? 2)
                            );
                            if (rate !== null) {
                              void runAction(
                                `comm-${o.id}`,
                                "/api/admin/commissions",
                                "POST",
                                {
                                  officeId: o.id,
                                  agreementType: "percentage",
                                  ratePercent: Number(rate) || 2,
                                  notes: "اتفاقية محدثة من الإدارة",
                                },
                                "تم تحديث اتفاقية العمولة."
                              );
                            }
                          }}
                        >
                          اتفاقية العمولة
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          {/* TAB 4: REQUESTS, VIEWINGS & PHOTOGRAPHY */}
          {tab === "operations" ? (
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="space-y-3">
                <h2 className="text-base font-bold text-ink">
                  طلبات «اطلب عقاراً» ({data.requests.length})
                </h2>
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                  {data.requests.map((r) => (
                    <div key={r.id} className="rounded-2xl border border-line p-3 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink">{r.customerName}</span>
                        <Badge tone={r.status === "matched" ? "success" : "neutral"}>
                          {r.status}
                        </Badge>
                      </div>
                      <p className="text-ink-secondary">
                        {PROPERTY_PURPOSE_LABELS[r.purpose]} · {PROPERTY_TYPE_LABELS[r.propertyType]}
                      </p>
                      <Select
                        value={r.status}
                        onChange={(e) =>
                          void runAction(
                            `req-${r.id}`,
                            `/api/admin/requests/${r.id}`,
                            "PATCH",
                            { status: e.target.value },
                            "تم تحديث حالة الطلب."
                          )
                        }
                        className="h-8 text-xs"
                      >
                        <option value="open">مفتوح</option>
                        <option value="matched">مطابق</option>
                        <option value="closed">مغلق</option>
                      </Select>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-bold text-ink">
                  مواعيد المعاينة ({data.viewings.length})
                </h2>
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                  {data.viewings.map((v) => (
                    <div key={v.id} className="rounded-2xl border border-line p-3 text-xs space-y-2">
                      <p className="font-bold text-ink">{v.propertyTitle}</p>
                      <p className="text-ink-secondary">
                        {v.customerName} · {v.preferredDate} ({v.preferredSlot})
                      </p>
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            void runAction(
                              `view-${v.id}`,
                              `/api/viewings/${v.id}`,
                              "PATCH",
                              { status: "confirmed", confirmedDateTime: `${v.preferredDate} ${v.preferredSlot}` },
                              "تم تأكيد الموعد وإشعار الزبون."
                            )
                          }
                        >
                          تأكيد
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            void runAction(
                              `view-done-${v.id}`,
                              `/api/viewings/${v.id}`,
                              "PATCH",
                              { status: "completed" },
                              "تم إكمال المعاينة."
                            )
                          }
                        >
                          إكمال
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-3">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-gold" />
                  <h2 className="text-base font-bold text-ink">
                    مواعيد التصوير ({data.photographyBookings.length})
                  </h2>
                </div>
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                  {data.photographyBookings.map((b) => (
                    <div key={b.id} className="rounded-2xl border border-line p-3 text-xs space-y-2">
                      <p className="font-bold text-ink">
                        {b.district} · {b.preferredDate}
                      </p>
                      <p className="text-ink-secondary">
                        {formatPriceIqd(b.packageFeeIqd)} · {b.status}
                      </p>
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            void runAction(
                              `photo-${b.id}`,
                              `/api/admin/photography/${b.id}`,
                              "PATCH",
                              { status: "scheduled" },
                              "تمت جدولة التصوير."
                            )
                          }
                        >
                          جدولة
                        </Button>
                        <Button
                          size="sm"
                          variant="gold"
                          onClick={() =>
                            void runAction(
                              `photo-done-${b.id}`,
                              `/api/admin/photography/${b.id}`,
                              "PATCH",
                              { status: "completed", paymentStatus: "paid" },
                              "تم إكمال التصوير."
                            )
                          }
                        >
                          مكتمل
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          {/* TAB 5: CONVERSATIONS & NOTIFICATIONS */}
          {tab === "comms" ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-4">
                <h2 className="text-base font-bold text-ink">
                  المحادثات والاستفسارات ({data.conversations.length})
                </h2>
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                  {data.conversations.map((c) => (
                    <Link
                      key={c.id}
                      href={`/conversations/${c.id}`}
                      className="block rounded-2xl border border-line p-3 hover:border-gold/50 transition-colors"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-ink">
                          {c.propertyTitle || "استفسار عام"}
                        </span>
                        <span className="text-ink-muted">
                          {formatArabicDate(c.lastMessageAt)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-ink-secondary">
                        {c.lastMessageText}
                      </p>
                    </Link>
                  ))}
                </div>
              </Card>

              <Card className="space-y-4">
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-gold" />
                  <h2 className="text-base font-bold text-ink">
                    إرسال إشعار فوري من الإدارة
                  </h2>
                </div>
                <form onSubmit={handleSendNotification} className="space-y-3">
                  <Select
                    value={notifRole}
                    onChange={(e) => setNotifRole(e.target.value)}
                  >
                    <option value="all">جميع المستخدمين</option>
                    <option value="customer">الزبائن فقط</option>
                    <option value="owner">أصحاب العقارات فقط</option>
                    <option value="office">المكاتب العقارية فقط</option>
                  </Select>
                  <Input
                    required
                    placeholder="عنوان الإشعار"
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                  />
                  <Textarea
                    required
                    placeholder="نص الإشعار..."
                    value={notifBody}
                    onChange={(e) => setNotifBody(e.target.value)}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={actionBusy === "broadcast"}
                  >
                    {actionBusy === "broadcast" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>إرسال الإشعار</span>
                  </Button>
                </form>
              </Card>
            </div>
          ) : null}

          {/* TAB 5.5: PROMOTIONAL CAMPAIGNS */}
          {tab === "promo" ? <PromoCampaignsPanel /> : null}

          {/* TAB 6: FINANCE, SETTINGS & AUDIT LOG */}
          {tab === "finance" ? (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="space-y-4">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-gold" />
                    <h2 className="text-base font-bold text-ink">
                      المدفوعات اليدوية ({data.payments.length})
                    </h2>
                  </div>

                  <form onSubmit={handleCreatePayment} className="grid gap-2 sm:grid-cols-3">
                    <Input
                      required
                      placeholder="معرّف العقار/الحجز"
                      value={payTargetId}
                      onChange={(e) => setPayTargetId(e.target.value)}
                    />
                    <Input
                      required
                      type="number"
                      placeholder="المبلغ (د.ع)"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                    />
                    <Button type="submit" size="sm" variant="primary">
                      تسجيل دفعة مؤكدة
                    </Button>
                  </form>

                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {data.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-line p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-ink">
                            {formatPriceIqd(p.amountIqd)} · {p.targetType}
                          </p>
                          <p className="text-ink-muted">
                            {p.status} · {p.referenceNumber || p.targetId}
                          </p>
                        </div>
                        {p.status === "pending_verification" ? (
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                void runAction(
                                  `pay-${p.id}`,
                                  "/api/admin/payments",
                                  "PATCH",
                                  { paymentId: p.id, status: "paid" },
                                  "تم تأكيد الدفعة."
                                )
                              }
                            >
                              تأكيد
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                void runAction(
                                  `pay-rej-${p.id}`,
                                  "/api/admin/payments",
                                  "PATCH",
                                  { paymentId: p.id, status: "rejected" },
                                  "تم رفض الدفعة."
                                )
                              }
                            >
                              رفض
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Settings className="h-5 w-5 text-gold" />
                    <h2 className="text-base font-bold text-ink">
                      أسعار الباقات وإعدادات المنصة
                    </h2>
                  </div>
                  <form onSubmit={handleSaveSettings} className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs text-ink-secondary">
                        رسوم الإعلان الأساسي (د.ع)
                      </label>
                      <Input
                        type="number"
                        dir="ltr"
                        value={basicFee}
                        onChange={(e) => setBasicFee(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-ink-secondary">
                        رسوم الإعلان + التصوير الاحترافي (د.ع)
                      </label>
                      <Input
                        type="number"
                        dir="ltr"
                        value={photoFee}
                        onChange={(e) => setPhotoFee(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-ink-secondary">
                        التذكير الدوري بتأكيد توفر العقار (أيام)
                      </label>
                      <Input
                        type="number"
                        dir="ltr"
                        min={7}
                        max={180}
                        value={reminderDays}
                        onChange={(e) => setReminderDays(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={actionBusy === "settings"}
                    >
                      حفظ الإعدادات
                    </Button>
                  </form>

                  <div className="border-t border-line pt-4 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-ink-muted">
                      تصدير نسخة احتياطية (JSON) من بيانات العقارات والحجوزات والدفعات الحالية:
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (!data) return;
                        const snapshot = {
                          exportedAt: new Date().toISOString(),
                          platform: "mulk-karbala",
                          stats: data.stats,
                          settings: data.settings,
                          properties: data.properties,
                          offices: data.offices,
                          requests: data.requests,
                          viewings: data.viewings,
                          payments: data.payments,
                          commissions: data.commissions,
                        };
                        const blob = new Blob(
                          [JSON.stringify(snapshot, null, 2)],
                          { type: "application/json;charset=utf-8" }
                        );
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `mulk-backup-${new Date().toISOString().slice(0, 10)}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      <Download className="h-4 w-4" />
                      <span>تصدير نسخة احتياطية</span>
                    </Button>
                  </div>
                </Card>
              </div>

              <Card className="space-y-4">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-gold" />
                  <h2 className="text-base font-bold text-ink">
                    سجل التدقيق الإداري ({data.auditLogs.length})
                  </h2>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {data.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-line/70 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink">{log.summary}</p>
                        <p className="text-ink-muted" dir="ltr">
                          {log.action} · {log.targetCollection}/{log.targetId}
                        </p>
                      </div>
                      <span className="shrink-0 text-ink-muted">
                        {formatArabicDate(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}
        </>
      ) : null}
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
