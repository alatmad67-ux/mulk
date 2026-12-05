"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Archive,
  CheckCircle2,
  Edit3,
  FileText,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { KARBALA_DISTRICTS } from "@/lib/constants/karbala";
import { toSafeArabicError } from "@/lib/errors";
import { cn, formatArabicDate, formatPriceIqd } from "@/lib/utils";
import type {
  ContractDealType,
  ContractStatus,
  OfficeContract,
  PropertyListing,
} from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";

const STATUS_LABELS: Record<ContractStatus, string> = {
  draft: "مسودة",
  ready_to_print: "جاهز للطباعة",
  printed: "مطبوع",
  archived: "مؤرشف",
};

const STATUS_TONES: Record<
  ContractStatus,
  "neutral" | "gold" | "success" | "warning"
> = {
  draft: "warning",
  ready_to_print: "gold",
  printed: "success",
  archived: "neutral",
};

interface OfficeContractsPanelProps {
  officeListings: PropertyListing[];
  officeActive: boolean;
  onStatsChange?: (contracts: OfficeContract[]) => void;
}

export function OfficeContractsPanel({
  officeListings,
  officeActive,
  onStatsChange,
}: OfficeContractsPanelProps) {
  const [contracts, setContracts] = useState<OfficeContract[]>([]);
  const [loading, setLoading] = useState(officeActive);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<"all" | ContractStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingContract, setViewingContract] = useState<OfficeContract | null>(
    null
  );

  // Form fields
  const [dealType, setDealType] = useState<ContractDealType>("sale");
  const [propertySource, setPropertySource] = useState<"platform" | "external">(
    "external"
  );
  const [propertyId, setPropertyId] = useState("");
  const [propertyTitle, setPropertyTitle] = useState("");
  const [propertyTypeLabel, setPropertyTypeLabel] = useState("بيت سكني");
  const [propertyDistrict, setPropertyDistrict] = useState<string>(
    KARBALA_DISTRICTS[0]
  );
  const [propertyAddress, setPropertyAddress] = useState("");
  const [propertyAreaSqm, setPropertyAreaSqm] = useState("");
  const [deedType, setDeedType] = useState("");

  const [firstPartyName, setFirstPartyName] = useState("");
  const [firstPartyPhone, setFirstPartyPhone] = useState("");
  const [firstPartyNotes, setFirstPartyNotes] = useState("");

  const [secondPartyName, setSecondPartyName] = useState("");
  const [secondPartyPhone, setSecondPartyPhone] = useState("");
  const [secondPartyNotes, setSecondPartyNotes] = useState("");

  const [amountIqd, setAmountIqd] = useState("");
  const [rentDuration, setRentDuration] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [additionalTerms, setAdditionalTerms] = useState("");
  const [notes, setNotes] = useState("");

  const fetchContracts = useCallback(async () => {
    if (!officeActive) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/office/contracts", { cache: "no-store" });
      const json = (await res.json()) as {
        contracts?: OfficeContract[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "تعذر تحميل العقود.");
      const list = json.contracts ?? [];
      setContracts(list);
      onStatsChange?.(list);
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تحميل سجل العقود."));
    } finally {
      setLoading(false);
    }
  }, [officeActive, onStatsChange]);

  useEffect(() => {
    if (!officeActive) return;
    let active = true;
    fetch("/api/office/contracts", { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as {
          contracts?: OfficeContract[];
          error?: string;
        };
        if (!res.ok) throw new Error(json.error || "تعذر تحميل العقود.");
        if (active) {
          const list = json.contracts ?? [];
          setContracts(list);
          onStatsChange?.(list);
        }
      })
      .catch((err) => {
        if (active) {
          setError(toSafeArabicError(err, "تعذر تحميل سجل العقود."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [officeActive, onStatsChange]);

  function resetForm() {
    setEditingId(null);
    setDealType("sale");
    setPropertySource("external");
    setPropertyId("");
    setPropertyTitle("");
    setPropertyTypeLabel("بيت سكني");
    setPropertyDistrict(KARBALA_DISTRICTS[0]);
    setPropertyAddress("");
    setPropertyAreaSqm("");
    setDeedType("");
    setFirstPartyName("");
    setFirstPartyPhone("");
    setFirstPartyNotes("");
    setSecondPartyName("");
    setSecondPartyPhone("");
    setSecondPartyNotes("");
    setAmountIqd("");
    setRentDuration("");
    setStartDate("");
    setEndDate("");
    setAdditionalTerms("");
    setNotes("");
  }

  function openNewContract() {
    resetForm();
    setEditorOpen(true);
    setError(null);
    setNotice(null);
  }

  function openEditContract(c: OfficeContract) {
    setEditingId(c.id);
    setDealType(c.dealType);
    setPropertySource(c.propertySource);
    setPropertyId(c.propertyId ?? "");
    setPropertyTitle(c.propertyTitle);
    setPropertyTypeLabel(c.propertyTypeLabel);
    setPropertyDistrict(c.propertyDistrict || KARBALA_DISTRICTS[0]);
    setPropertyAddress(c.propertyAddress);
    setPropertyAreaSqm(c.propertyAreaSqm ? String(c.propertyAreaSqm) : "");
    setDeedType(c.deedType);
    setFirstPartyName(c.firstParty.name);
    setFirstPartyPhone(c.firstParty.phone);
    setFirstPartyNotes(c.firstParty.identifierNotes);
    setSecondPartyName(c.secondParty.name);
    setSecondPartyPhone(c.secondParty.phone);
    setSecondPartyNotes(c.secondParty.identifierNotes);
    setAmountIqd(String(c.amountIqd));
    setRentDuration(c.rentDuration);
    setStartDate(c.startDate);
    setEndDate(c.endDate);
    setAdditionalTerms(c.additionalTerms);
    setNotes(c.notes);
    setEditorOpen(true);
    setError(null);
    setNotice(null);
  }

  function handleSelectPlatformProperty(selectedId: string) {
    setPropertyId(selectedId);
    const found = officeListings.find((p) => p.id === selectedId);
    if (found) {
      setPropertyTitle(found.title);
      setPropertyDistrict(found.district);
      setPropertyAddress(found.addressDetails);
      setPropertyAreaSqm(String(found.areaSqm));
      setDeedType(found.deedType);
      setAmountIqd(String(found.priceIqd));
      setDealType(found.purpose);
    }
  }

  async function handleSaveContract(
    e: FormEvent,
    targetStatus: ContractStatus = "draft"
  ) {
    e.preventDefault();
    setBusyId(editingId ?? "create");
    setError(null);
    setNotice(null);

    const payload = {
      dealType,
      status: targetStatus,
      propertySource,
      propertyId: propertySource === "platform" ? propertyId : null,
      propertyTitle,
      propertyTypeLabel,
      propertyDistrict,
      propertyAddress,
      propertyAreaSqm: propertyAreaSqm ? Number(propertyAreaSqm) : null,
      deedType,
      firstParty: {
        name: firstPartyName,
        phone: firstPartyPhone,
        identifierNotes: firstPartyNotes,
      },
      secondParty: {
        name: secondPartyName,
        phone: secondPartyPhone,
        identifierNotes: secondPartyNotes,
      },
      amountIqd: Number(amountIqd) || 0,
      rentDuration,
      startDate,
      endDate,
      additionalTerms,
      notes,
    };

    try {
      const url = editingId
        ? `/api/office/contracts/${editingId}`
        : "/api/office/contracts";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر حفظ بيانات العقد.");

      setNotice(
        editingId
          ? "تم حفظ تحديثات العقد بنجاح."
          : "تم إنشاء سجل العقد بنجاح."
      );
      setEditorOpen(false);
      resetForm();
      await fetchContracts();
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر حفظ العقد، يرجى مراجعة البيانات."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatusTransition(id: string, nextStatus: ContractStatus) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/office/contracts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر تغيير حالة العقد.");
      setNotice(`تم تحديث حالة العقد إلى «${STATUS_LABELS[nextStatus]}».`);
      await fetchContracts();
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تحديث حالة العقد."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteDraft(id: string) {
    if (!window.confirm("حذف مسودة العقد هذه نهائياً؟")) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/office/contracts/${id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر حذف المسودة.");
      setNotice("تم حذف المسودة بنجاح.");
      await fetchContracts();
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر حذف المسودة."));
    } finally {
      setBusyId(null);
    }
  }

  if (!officeActive) {
    return (
      <EmptyState
        icon={<FileText className="h-6 w-6" />}
        title="إدارة العقود متاحة بعد اعتماد المكتب"
        description="بعد موافقة المدير العام على حساب المكتب، ستتمكن من تنظيم مسودات العقود وأرشفتها."
      />
    );
  }

  const filteredContracts = contracts.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      c.contractNumber.toLowerCase().includes(q) ||
      c.firstParty.name.toLowerCase().includes(q) ||
      c.secondParty.name.toLowerCase().includes(q) ||
      (c.propertyCode ?? "").toLowerCase().includes(q) ||
      c.propertyTitle.toLowerCase().includes(q) ||
      (c.dealType === "sale" ? "بيع" : "إيجار").includes(q) ||
      c.startDate.includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <Card className="border-gold/25 bg-gold-soft/20 p-4 text-xs leading-relaxed text-ink-secondary space-y-1">
        <p className="font-bold text-ink">
          ملاحظة هيكلية حول نظام العقود:
        </p>
        <p>
          يُستخدم هذا القسم لتنظيم بيانات العقود الورقية الخاصة بالمكتب (بيع / إيجار)
          وتجهيزها للطباعة والتوقيع الورقي وختم المكتب لاحقاً؛ ولا يولّد نصوصاً
          قانونية نهائية إلا بعد اعتماد قوالب PDF المراجعة قانونياً.
        </p>
      </Card>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
          <Input
            type="search"
            placeholder="ابحث برقم العقد، اسم الطرف، رقم العقار، أو التاريخ..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10"
          />
        </div>

        <Button type="button" variant="primary" size="sm" onClick={openNewContract}>
          <Plus className="h-4 w-4" />
          <span>إنشاء عقد جديد</span>
        </Button>
      </div>

      {/* Status Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {(
          [
            ["all", `الكل (${contracts.length})`],
            ["draft", `مسودات (${contracts.filter((c) => c.status === "draft").length})`],
            [
              "ready_to_print",
              `جاهزة للطباعة (${contracts.filter((c) => c.status === "ready_to_print").length})`,
            ],
            ["printed", `مطبوعة (${contracts.filter((c) => c.status === "printed").length})`],
            [
              "archived",
              `الأرشيف (${contracts.filter((c) => c.status === "archived").length})`,
            ],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={cn(
              "shrink-0 rounded-2xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
              statusFilter === key
                ? "bg-navy text-gold"
                : "border border-line bg-surface text-ink-secondary hover:text-ink"
            )}
          >
            {label}
          </button>
        ))}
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

      {loading ? (
        <div className="h-44 animate-pulse rounded-3xl bg-surface-muted" />
      ) : filteredContracts.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="لا توجد عقود مطابقة حالياً"
          description="يمكنك إنشاء مسودة عقد جديدة سواء لعقار مسجل في مُلك أو عقار خارجي."
          action={
            <Button type="button" variant="primary" size="sm" onClick={openNewContract}>
              <Plus className="h-4 w-4" />
              <span>إنشاء عقد جديد</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredContracts.map((c) => (
            <Card key={c.id} className="space-y-3 p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-gold tabular-nums" dir="ltr">
                      {c.contractNumber}
                    </span>
                    <Badge tone={c.dealType === "sale" ? "navy" : "gold"}>
                      {c.dealType === "sale" ? "بيع" : "إيجار"}
                    </Badge>
                    <Badge tone={STATUS_TONES[c.status]}>
                      {STATUS_LABELS[c.status]}
                    </Badge>
                    {c.propertyCode ? (
                      <span className="text-[11px] text-ink-muted" dir="ltr">
                        #{c.propertyCode}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="text-sm font-bold text-ink">{c.propertyTitle}</h3>
                  <p className="text-xs text-ink-secondary">
                    الطرف الأول: <strong>{c.firstParty.name}</strong> · الطرف الثاني:{" "}
                    <strong>{c.secondParty.name}</strong>
                  </p>
                  <p className="text-xs text-ink-muted">
                    القيمة: <strong className="text-ink">{formatPriceIqd(c.amountIqd)}</strong> ·{" "}
                    {c.propertyDistrict} · آخر تحديث: {formatArabicDate(c.updatedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setViewingContract(c)}
                  >
                    <span>التفاصيل</span>
                  </Button>

                  {c.status !== "archived" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => openEditContract(c)}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </Button>
                  ) : null}

                  {c.status === "draft" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={busyId === c.id}
                      onClick={() => void handleStatusTransition(c.id, "ready_to_print")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>جاهز للطباعة</span>
                    </Button>
                  ) : null}

                  {c.status === "ready_to_print" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={busyId === c.id}
                      onClick={() => void handleStatusTransition(c.id, "printed")}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>تسجيل كمطبوع</span>
                    </Button>
                  ) : null}

                  {c.status !== "archived" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busyId === c.id}
                      onClick={() => void handleStatusTransition(c.id, "archived")}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>أرشفة</span>
                    </Button>
                  ) : null}

                  {c.status === "draft" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={busyId === c.id}
                      onClick={() => void handleDeleteDraft(c.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {editorOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5 overflow-y-auto">
          <div className="my-auto w-full max-w-2xl rounded-3xl border border-line bg-surface p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="text-base font-bold text-ink">
                {editingId ? "تعديل بيانات العقد" : "إنشاء مسودة عقد جديدة"}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-xl p-1.5 text-ink-muted hover:bg-surface-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveContract(e, "draft")}
              className="space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    نوع المعاملة *
                  </label>
                  <Select
                    value={dealType}
                    onChange={(e) => setDealType(e.target.value as ContractDealType)}
                  >
                    <option value="sale">بيع عقار</option>
                    <option value="rent">إيجار عقار</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    مصدر بيانات العقار
                  </label>
                  <Select
                    value={propertySource}
                    onChange={(e) =>
                      setPropertySource(e.target.value as "platform" | "external")
                    }
                    disabled={Boolean(editingId)}
                  >
                    <option value="external">عقار خارجي (غير مسجل بالمنصة)</option>
                    <option value="platform">ربط بعقار من عقارات المكتب في مُلك</option>
                  </Select>
                </div>
              </div>

              {propertySource === "platform" && !editingId ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    اختر العقار من قائمتك
                  </label>
                  <Select
                    value={propertyId}
                    onChange={(e) => handleSelectPlatformProperty(e.target.value)}
                  >
                    <option value="">-- اختر العقار --</option>
                    {officeListings.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} — {p.district} ({formatPriceIqd(p.priceIqd)})
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    عنوان / وصف العقار *
                  </label>
                  <Input
                    required
                    value={propertyTitle}
                    onChange={(e) => setPropertyTitle(e.target.value)}
                    placeholder="مثال: دار سكني 200 م² - حي الحسين"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    المنطقة في كربلاء
                  </label>
                  <Select
                    value={propertyDistrict}
                    onChange={(e) => setPropertyDistrict(e.target.value)}
                  >
                    {KARBALA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    المساحة (م²)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={propertyAreaSqm}
                    onChange={(e) => setPropertyAreaSqm(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    نوع السند / الملكية (اختياري)
                  </label>
                  <Input
                    value={deedType}
                    onChange={(e) => setDeedType(e.target.value)}
                    placeholder="طابو صرف، سند زراعي..."
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-line p-3">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-ink">بيانات الطرف الأول</p>
                  <Input
                    required
                    placeholder="الاسم الكامل *"
                    value={firstPartyName}
                    onChange={(e) => setFirstPartyName(e.target.value)}
                  />
                  <Input
                    dir="ltr"
                    placeholder="رقم الهاتف"
                    value={firstPartyPhone}
                    onChange={(e) => setFirstPartyPhone(e.target.value)}
                  />
                  <Input
                    placeholder="ملاحظات الهوية / الصفة"
                    value={firstPartyNotes}
                    onChange={(e) => setFirstPartyNotes(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-ink">بيانات الطرف الثاني</p>
                  <Input
                    required
                    placeholder="الاسم الكامل *"
                    value={secondPartyName}
                    onChange={(e) => setSecondPartyName(e.target.value)}
                  />
                  <Input
                    dir="ltr"
                    placeholder="رقم الهاتف"
                    value={secondPartyPhone}
                    onChange={(e) => setSecondPartyPhone(e.target.value)}
                  />
                  <Input
                    placeholder="ملاحظات الهوية / الصفة"
                    value={secondPartyNotes}
                    onChange={(e) => setSecondPartyNotes(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    {dealType === "sale"
                      ? "مبلغ البيع الكلي (د.ع) *"
                      : "بدل الإيجار (د.ع) *"}
                  </label>
                  <Input
                    required
                    type="number"
                    min={0}
                    dir="ltr"
                    value={amountIqd}
                    onChange={(e) => setAmountIqd(e.target.value)}
                  />
                </div>

                {dealType === "rent" ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      مدة الإيجار
                    </label>
                    <Input
                      placeholder="مثال: سنة واحدة"
                      value={rentDuration}
                      onChange={(e) => setRentDuration(e.target.value)}
                    />
                  </div>
                ) : null}

                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    تاريخ البداية
                  </label>
                  <Input
                    type="date"
                    dir="ltr"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>

                {dealType === "rent" ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-secondary">
                      تاريخ الانتهاء
                    </label>
                    <Input
                      type="date"
                      dir="ltr"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  الشروط والبيانات الإضافية المتفق عليها بين الطرفين
                </label>
                <Textarea
                  placeholder="أدخل أي شروط خاصة يدونها المكتب..."
                  value={additionalTerms}
                  onChange={(e) => setAdditionalTerms(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  ملاحظات داخلية للمكتب
                </label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-line">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditorOpen(false)}
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  disabled={busyId !== null}
                >
                  {busyId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>حفظ كمسودة</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={busyId !== null}
                  onClick={(e) =>
                    void handleSaveContract(e as unknown as FormEvent, "ready_to_print")
                  }
                >
                  <span>حفظ كجاهز للطباعة</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Contract Details Drawer */}
      {viewingContract ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-line bg-surface p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <p className="text-xs font-bold text-gold" dir="ltr">
                  {viewingContract.contractNumber}
                </p>
                <h3 className="text-base font-bold text-ink">
                  {viewingContract.propertyTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingContract(null)}
                className="rounded-xl p-1.5 text-ink-muted hover:bg-surface-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-ink-secondary">
              <p>
                <strong>النوع والحالة:</strong>{" "}
                {viewingContract.dealType === "sale" ? "بيع" : "إيجار"} —{" "}
                {STATUS_LABELS[viewingContract.status]}
              </p>
              <p>
                <strong>الطرف الأول:</strong> {viewingContract.firstParty.name}{" "}
                {viewingContract.firstParty.phone
                  ? `(${viewingContract.firstParty.phone})`
                  : ""}
              </p>
              <p>
                <strong>الطرف الثاني:</strong> {viewingContract.secondParty.name}{" "}
                {viewingContract.secondParty.phone
                  ? `(${viewingContract.secondParty.phone})`
                  : ""}
              </p>
              <p>
                <strong>المبلغ:</strong> {formatPriceIqd(viewingContract.amountIqd)}
              </p>
              {viewingContract.rentDuration ? (
                <p>
                  <strong>المدة:</strong> {viewingContract.rentDuration}
                </p>
              ) : null}
              {viewingContract.additionalTerms ? (
                <div className="rounded-xl bg-surface-muted p-3">
                  <p className="font-bold text-ink mb-1">الشروط المدونة:</p>
                  <p className="whitespace-pre-line">{viewingContract.additionalTerms}</p>
                </div>
              ) : null}
              <div className="rounded-xl border border-gold/25 bg-gold-soft/20 p-3 text-[11px]">
                حالة قالب الطباعة القانوني (PDF):{" "}
                <strong>بانتظار ربط النماذج الورقية المعتمدة قانونياً</strong>. عند إضافتها
                لاحقاً سيتاح زر توليد PDF وأرشفة النسخة الموقّعة ورقياً.
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setViewingContract(null)}
              >
                إغلاق
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
