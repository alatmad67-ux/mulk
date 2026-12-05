"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  PlusCircle,
  Send,
  Settings,
  Trash2,
} from "lucide-react";
import {
  AVAILABILITY_LABELS_AR,
  KARBALA_DISTRICTS,
} from "@/lib/constants/karbala";
import { toSafeArabicError } from "@/lib/errors";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import {
  cn,
  formatArabicDate,
  formatPriceIqd,
  getEffectivePropertyCode,
} from "@/lib/utils";
import type {
  AuditLogEntry,
  AvailabilityStatus,
  Conversation,
  OfficeContract,
  PropertyListing,
  RealEstateOffice,
  UserProfile,
  ViewingAppointment,
} from "@/types/domain";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/dashboard/role-gate";
import { OfficeContractsPanel } from "@/components/office/office-contracts-panel";
import { CloudinaryUploadField } from "@/components/ui/cloudinary-upload-field";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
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

type OfficeDashboardTab =
  | "overview"
  | "properties"
  | "inquiries"
  | "contracts"
  | "profile"
  | "activity";

function OfficeDashboardContent({ profile }: { profile: UserProfile }) {
  const [activeTab, setActiveTab] = useState<OfficeDashboardTab>("overview");
  const [office, setOffice] = useState<RealEstateOffice | null>(null);
  const [listings, setListings] = useState<PropertyListing[]>([]);
  const [viewings, setViewings] = useState<ViewingAppointment[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [contractsSummary, setContractsSummary] = useState<OfficeContract[]>([]);
  const [activityLogs, setActivityLogs] = useState<AuditLogEntry[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);

  // Editable profile fields
  const [officeName, setOfficeName] = useState("");
  const [responsibleName, setResponsibleName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [district, setDistrict] = useState<string>(KARBALA_DISTRICTS[0]);
  const [address, setAddress] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [establishedYear, setEstablishedYear] = useState("");
  const [slug, setSlug] = useState("");
  const [servicesText, setServicesText] = useState("");
  const [bio, setBio] = useState("");

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadActivity = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const res = await fetch("/api/office/activity", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { logs?: AuditLogEntry[] };
      if (Array.isArray(json.logs)) {
        setActivityLogs(json.logs);
      }
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db || !profile.officeId) return;

    const unsubOffice = onSnapshot(
      doc(db, COLLECTIONS.OFFICES, profile.officeId),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() } as RealEstateOffice;
          setOffice(data);
          setOfficeName(data.name ?? "");
          setResponsibleName(data.responsibleName ?? "");
          setPhone(data.phone ?? "");
          setWhatsapp(data.whatsapp ?? "");
          setDistrict(data.district ?? KARBALA_DISTRICTS[0]);
          setAddress(data.address ?? "");
          setLicenseNumber(data.licenseNumber ?? "");
          setEstablishedYear(
            data.establishedYear ? String(data.establishedYear) : ""
          );
          setSlug(data.slug ?? "");
          setServicesText((data.services ?? []).join("، "));
          setBio(data.bio ?? "");
        }
      },
      () => {}
    );

    const unsubListings = onSnapshot(
      query(
        collection(db, COLLECTIONS.PROPERTIES),
        where("officeId", "==", profile.officeId),
        orderBy("createdAt", "desc")
      ),
      (snap) =>
        setListings(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PropertyListing)
        ),
      () => {}
    );

    const unsubViewings = onSnapshot(
      query(
        collection(db, COLLECTIONS.VIEWINGS),
        where("handlerUid", "==", profile.uid),
        orderBy("createdAt", "desc")
      ),
      (snap) =>
        setViewings(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ViewingAppointment)
        ),
      () => {}
    );

    const unsubConvs = onSnapshot(
      query(
        collection(db, COLLECTIONS.CONVERSATIONS),
        where("participantUids", "array-contains", profile.uid),
        orderBy("lastMessageAt", "desc")
      ),
      (snap) =>
        setConversations(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Conversation)
        ),
      () => {}
    );

    return () => {
      unsubOffice();
      unsubListings();
      unsubViewings();
      unsubConvs();
    };
  }, [profile.officeId, profile.uid]);

  useEffect(() => {
    let active = true;
    if (profile.accountStatus === "active") {
      fetch("/api/office/contracts", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json: { contracts?: OfficeContract[] } | null) => {
          if (active && Array.isArray(json?.contracts)) {
            setContractsSummary(json.contracts);
          }
        })
        .catch(() => {});
    }

    fetch("/api/office/activity", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { logs?: AuditLogEntry[] } | null) => {
        if (active && Array.isArray(json?.logs)) {
          setActivityLogs(json.logs);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [profile.accountStatus]);

  async function patchOfficeProfile(
    payload: Record<string, unknown>,
    successMessage: string
  ) {
    setSaving(true);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/offices/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        office?: RealEstateOffice;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "تعذر تحديث بيانات المكتب.");
      if (json.office) setOffice(json.office);
      setSavedNotice(successMessage);
      void loadActivity();
    } catch (err) {
      setErrorMsg(toSafeArabicError(err, "تعذر تحديث بيانات المكتب."));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveOfficeInfo(e: FormEvent, resubmit = false) {
    e.preventDefault();
    const services = servicesText
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    await patchOfficeProfile(
      {
        name: officeName,
        responsibleName,
        phone,
        whatsapp,
        district,
        address,
        licenseNumber,
        establishedYear: establishedYear ? Number(establishedYear) : null,
        slug,
        services,
        bio,
        resubmit,
      },
      resubmit
        ? "تم تحديث بيانات المكتب وإعادة إرسال طلب الاعتماد للمراجعة."
        : "تم حفظ تحديثات ملف المكتب بنجاح."
    );
  }

  async function updateListing(
    id: string,
    payload: Record<string, unknown>,
    msg: string
  ) {
    setBusyId(id);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/properties/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر تحديث العقار.");
      setSavedNotice(msg);
      void loadActivity();
    } catch (err) {
      setErrorMsg(toSafeArabicError(err, "تعذر تحديث العقار."));
    } finally {
      setBusyId(null);
    }
  }

  async function updateViewing(
    id: string,
    status: "confirmed" | "completed" | "cancelled",
    confirmedDateTime?: string
  ) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/viewings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, confirmedDateTime }),
      });
      if (res.ok) setSavedNotice("تم تحديث موعد المعاينة.");
    } finally {
      setBusyId(null);
    }
  }

  // Real computed statistics (zero placeholders)
  const publishedCount = listings.filter(
    (l) => l.moderationStatus === "approved"
  ).length;
  const pendingReviewCount = listings.filter(
    (l) => l.moderationStatus === "pending_review"
  ).length;
  const soldCount = listings.filter(
    (l) => l.availabilityStatus === "sold"
  ).length;
  const rentedCount = listings.filter(
    (l) => l.availabilityStatus === "rented"
  ).length;
  const inquiriesCount = conversations.length + viewings.length;
  const totalContractsCount = contractsSummary.length;
  const draftContractsCount = contractsSummary.filter(
    (c) => c.status === "draft"
  ).length;
  const archivedContractsCount = contractsSummary.filter(
    (c) => c.status === "archived"
  ).length;

  const isOfficeActive = office?.status === "active";

  const tabs: Array<{
    key: OfficeDashboardTab;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { key: "overview", label: "نظرة عامة", icon: LayoutDashboard },
    { key: "properties", label: `عقاراتي (${listings.length})`, icon: Building2 },
    { key: "inquiries", label: `الاستفسارات (${inquiriesCount})`, icon: MessageSquare },
    { key: "contracts", label: `العقود (${totalContractsCount})`, icon: FileText },
    { key: "profile", label: "ملف المكتب", icon: Settings },
    { key: "activity", label: "سجل النشاط", icon: Activity },
  ];

  return (
    <DashboardShell
      title={office ? `لوحة مكتب: ${office.name}` : "لوحة المكتب العقاري"}
      subtitle="إدارة العقارات، الاستفسارات، العقود، وملف المكتب العام في كربلاء المقدسة."
      actions={
        <div className="flex flex-wrap gap-2">
          {isOfficeActive ? (
            <>
              <Link href="/properties/new">
                <Button variant="primary" size="sm">
                  <PlusCircle className="h-4 w-4" />
                  <span>إضافة عقار</span>
                </Button>
              </Link>
              <Link href={`/o/${encodeURIComponent(office.slug)}`}>
                <Button variant="secondary" size="sm">
                  <ExternalLink className="h-4 w-4" />
                  <span>الصفحة العامة</span>
                </Button>
              </Link>
            </>
          ) : null}
        </div>
      }
    >
      {/* Approval / Rejection Banner */}
      {office && office.status !== "active" ? (
        <Card
          className={cn(
            "space-y-2",
            office.status === "rejected"
              ? "border-rose-500/30 bg-rose-500/10"
              : "border-amber-500/30 bg-amber-500/10"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
              <AlertTriangle className="h-4 w-4 text-gold" />
              <span>حالة اعتماد المكتب</span>
            </h2>
            <OfficeStatusPill status={office.status} />
          </div>

          {office.status === "rejected" ? (
            <>
              <p className="text-xs leading-relaxed text-rose-700 dark:text-rose-300">
                <strong>سبب الرفض:</strong>{" "}
                {office.rejectionReason ||
                  "يرجى مراجعة بيانات المكتب واستكمال المتطلبات."}
              </p>
              <div className="pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => setActiveTab("profile")}
                >
                  تعديل البيانات وإعادة الإرسال
                </Button>
              </div>
            </>
          ) : (
            <p className="text-xs leading-relaxed text-ink-secondary">
              حساب المكتب قيد المراجعة الإدارية حالياً. لا يمكن نشر العقارات أو فتح
              صفحة المكتب للعامة أو إدارة العقود إلا بعد اعتماد المدير العام.
            </p>
          )}
        </Card>
      ) : null}

      {savedNotice ? (
        <p className="flex items-center gap-1.5 rounded-2xl bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedNotice}</span>
        </p>
      ) : null}
      {errorMsg ? (
        <p className="rounded-2xl bg-rose-500/10 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
          {errorMsg}
        </p>
      ) : null}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
                activeTab === item.key
                  ? "bg-navy text-gold shadow-xs"
                  : "border border-line bg-surface text-ink-secondary hover:text-ink"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Overview & Real Statistics */}
      {activeTab === "overview" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4 space-y-1">
              <p className="text-xs text-ink-muted">العقارات المنشورة</p>
              <p className="text-2xl font-bold text-ink tabular-nums">
                {publishedCount}
              </p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs text-ink-muted">قيد المراجعة</p>
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {pendingReviewCount}
              </p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs text-ink-muted">العقارات المباعة</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {soldCount}
              </p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs text-ink-muted">العقارات المؤجرة</p>
              <p className="text-2xl font-bold text-ink tabular-nums">
                {rentedCount}
              </p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs text-ink-muted">الاستفسارات</p>
              <p className="text-2xl font-bold text-gold tabular-nums">
                {inquiriesCount}
              </p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs text-ink-muted">إجمالي العقود</p>
              <p className="text-2xl font-bold text-ink tabular-nums">
                {totalContractsCount}
              </p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs text-ink-muted">مسودات العقود</p>
              <p className="text-2xl font-bold text-ink tabular-nums">
                {draftContractsCount}
              </p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs text-ink-muted">العقود المؤرشفة</p>
              <p className="text-2xl font-bold text-ink tabular-nums">
                {archivedContractsCount}
              </p>
            </Card>
          </div>

          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="space-y-0.5">
              <p className="text-xs text-ink-muted">اتفاقية العمولة</p>
              <p className="text-sm font-bold text-gold">
                {office?.commissionAgreement
                  ? office.commissionAgreement.type === "percentage"
                    ? `${office.commissionAgreement.ratePercent}%`
                    : formatPriceIqd(office.commissionAgreement.fixedAmountIqd ?? 0)
                  : "تُحدد بالتنسيق مع الإدارة"}
              </p>
            </div>
            {office ? (
              <div className="text-xs text-ink-secondary">
                <span>الرابط العام: </span>
                <Link
                  href={`/o/${encodeURIComponent(office.slug)}`}
                  className="font-semibold text-gold hover:underline"
                  dir="ltr"
                >
                  /o/{office.slug}
                </Link>
              </div>
            ) : null}
          </Card>

          <FcmPermissionCard />
        </div>
      ) : null}

      {/* 2. Office Properties */}
      {activeTab === "properties" ? (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">
              عقارات المكتب ({listings.length})
            </h2>
            {isOfficeActive ? (
              <Link href="/properties/new">
                <Button size="sm" variant="primary">
                  <PlusCircle className="h-4 w-4" />
                  <span>إضافة عقار</span>
                </Button>
              </Link>
            ) : null}
          </div>

          {listings.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title="لا توجد عقارات للمكتب بعد"
              description="بعد تفعيل المكتب، أضف عقارك الأول ليظهر في دليل المكتب والبحث العام."
            />
          ) : (
            <div className="space-y-3">
              {listings.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-gold" dir="ltr">
                        #{getEffectivePropertyCode(item)}
                      </span>
                      <span className="text-sm font-bold text-ink">{item.title}</span>
                      <ModerationPill status={item.moderationStatus} />
                      <AvailabilityPill status={item.availabilityStatus} />
                    </div>
                    <p className="text-xs text-ink-secondary">
                      {item.district} · {formatPriceIqd(item.priceIqd)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={item.availabilityStatus}
                      disabled={busyId === item.id}
                      onChange={(e) =>
                        void updateListing(
                          item.id,
                          { availabilityStatus: e.target.value as AvailabilityStatus },
                          "تم تحديث حالة العقار."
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

                    {item.moderationStatus === "draft" ? (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          void updateListing(
                            item.id,
                            { submitAction: "submit" },
                            "تم إرسال الإعلان للمراجعة."
                          )
                        }
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>إرسال</span>
                      </Button>
                    ) : null}

                    <Link href={`/properties/${item.id}/edit`}>
                      <Button size="sm" variant="secondary">
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>تعديل</span>
                      </Button>
                    </Link>

                    {item.moderationStatus !== "approved" ? (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          if (!window.confirm("حذف الإعلان؟")) return;
                          await fetch(`/api/properties/${item.id}`, {
                            method: "DELETE",
                          });
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {/* 3. Inquiries & Conversations */}
      {activeTab === "inquiries" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-gold" />
              <h2 className="text-base font-bold text-ink">
                طلبات المعاينة الواردة ({viewings.length})
              </h2>
            </div>
            {viewings.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="h-5 w-5" />}
                title="لا توجد طلبات معاينة"
                description="ستظهر هنا طلبات المعاينة الخاصة بعقارات مكتبك."
              />
            ) : (
              <div className="space-y-2.5">
                {viewings.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-line p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-ink">{v.propertyTitle}</span>
                      <Badge tone={v.status === "confirmed" ? "success" : "warning"}>
                        {v.status}
                      </Badge>
                    </div>
                    <p className="text-ink-secondary">
                      {v.customerName} ({v.customerPhone || "بدون رقم"}) ·{" "}
                      {v.preferredDate} ({v.preferredSlot})
                    </p>
                    {v.status === "requested" ? (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busyId === v.id}
                          onClick={() =>
                            void updateViewing(
                              v.id,
                              "confirmed",
                              `${v.preferredDate} ${v.preferredSlot}`
                            )
                          }
                        >
                          تأكيد الموعد
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busyId === v.id}
                          onClick={() => void updateViewing(v.id, "cancelled")}
                        >
                          إلغاء
                        </Button>
                      </div>
                    ) : v.status === "confirmed" ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === v.id}
                        onClick={() => void updateViewing(v.id, "completed")}
                      >
                        تمت المعاينة
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-gold" />
              <h2 className="text-base font-bold text-ink">
                محادثات الزبائن ({conversations.length})
              </h2>
            </div>
            {conversations.length === 0 ? (
              <EmptyState
                icon={<MessageSquare className="h-5 w-5" />}
                title="لا توجد محادثات بعد"
                description="ستظهر هنا رسائل الزبائن حول عقارات المكتب."
              />
            ) : (
              <div className="space-y-2.5">
                {conversations.map((c) => (
                  <Link
                    key={c.id}
                    href={`/conversations/${c.id}`}
                    className="block rounded-2xl border border-line p-3.5 hover:border-gold/50 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-ink">
                        {c.propertyTitle || "استفسار عقاري"}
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
            )}
          </Card>
        </div>
      ) : null}

      {/* 4. Contracts Management */}
      {activeTab === "contracts" ? (
        <OfficeContractsPanel
          officeListings={listings}
          officeActive={Boolean(isOfficeActive)}
          onStatsChange={(list) => setContractsSummary(list)}
        />
      ) : null}

      {/* 5. Office Profile & Media */}
      {activeTab === "profile" && office ? (
        <Card className="space-y-5">
          <h2 className="text-base font-bold text-ink">
            ملف المكتب العقاري والرابط المستقل
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <CloudinaryUploadField
              purpose="office_logo"
              label="شعار المكتب"
              onUploaded={(asset) =>
                void patchOfficeProfile(
                  { logoUrl: asset.secureUrl },
                  "تم تحديث شعار المكتب بنجاح."
                )
              }
            />
            <CloudinaryUploadField
              purpose="office_cover"
              label="صورة غلاف المكتب"
              onUploaded={(asset) =>
                void patchOfficeProfile(
                  { coverUrl: asset.secureUrl },
                  "تم تحديث غلاف المكتب بنجاح."
                )
              }
            />
          </div>

          <form
            onSubmit={(e) => void handleSaveOfficeInfo(e, false)}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  اسم المكتب العقاري *
                </label>
                <Input
                  required
                  value={officeName}
                  onChange={(e) => setOfficeName(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  اسم المسؤول
                </label>
                <Input
                  value={responsibleName}
                  onChange={(e) => setResponsibleName(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  رقم هاتف المكتب
                </label>
                <Input
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  رقم واتساب المكتب
                </label>
                <Input
                  dir="ltr"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  المنطقة
                </label>
                <Select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                >
                  {KARBALA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  العنوان التفصيلي
                </label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  رقم الإجازة العقارية
                </label>
                <Input
                  dir="ltr"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  سنة التأسيس
                </label>
                <Input
                  type="number"
                  dir="ltr"
                  value={establishedYear}
                  onChange={(e) => setEstablishedYear(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  الرابط المختصر (/o/...) — يحفظ التحويل من القديم تلقائياً
                </label>
                <Input
                  dir="ltr"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                  الخدمات المقدمة (افصل بفاصلة ،)
                </label>
                <Input
                  value={servicesText}
                  onChange={(e) => setServicesText(e.target.value)}
                  placeholder="بيع، إيجار، إدارة أملاك، تثمين عقاري"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                نبذة عن المكتب
              </label>
              <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>حفظ بيانات المكتب</span>
              </Button>

              {office.status === "rejected" ? (
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  disabled={saving}
                  onClick={(e) =>
                    void handleSaveOfficeInfo(e as unknown as FormEvent, true)
                  }
                >
                  <Send className="h-4 w-4" />
                  <span>حفظ وإعادة الإرسال للمراجعة</span>
                </Button>
              ) : null}
            </div>
          </form>
        </Card>
      ) : null}

      {/* 6. Office Activity Log */}
      {activeTab === "activity" ? (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <Activity className="h-5 w-5 text-gold" />
              <span>سجل نشاط المكتب</span>
            </h2>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void loadActivity()}
            >
              تحديث
            </Button>
          </div>

          {loadingActivity ? (
            <div className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
          ) : activityLogs.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="لا توجد أحداث مسجلة بعد"
              description="تُسجّل هنا عمليات إضافة العقارات، تعديلها، العقود، وتحديثات ملف المكتب."
            />
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-line px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-ink">{log.summary}</p>
                    <p className="text-[11px] text-ink-muted" dir="ltr">
                      {log.action}
                    </p>
                  </div>
                  <span className="shrink-0 text-ink-muted">
                    {formatArabicDate(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}
    </DashboardShell>
  );
}

export default function OfficeDashboardPage() {
  return (
    <RoleGate allowedRoles={["office"]}>
      {(profile) => <OfficeDashboardContent profile={profile} />}
    </RoleGate>
  );
}
