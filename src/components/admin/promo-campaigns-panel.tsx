"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Megaphone,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { cn, formatArabicDate } from "@/lib/utils";
import { toSafeArabicError } from "@/lib/errors";
import type { PromoCampaign, PromoTargetAudience } from "@/types/domain";
import { CloudinaryUploadField } from "@/components/ui/cloudinary-upload-field";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";

const AUDIENCE_LABELS: Record<PromoTargetAudience, string> = {
  all: "جميع المستخدمين",
  customer: "الزبائن",
  owner: "أصحاب العقارات",
  office: "المكاتب العقارية",
};

export function PromoCampaignsPanel() {
  const [campaigns, setCampaigns] = useState<PromoCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Campaign form state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [link, setLink] = useState("/properties");
  const [targetAudience, setTargetAudience] =
    useState<PromoTargetAudience>("all");
  const [sendMode, setSendMode] = useState<"send_now" | "schedule">("send_now");
  const [scheduledAt, setScheduledAt] = useState("");

  // Confirmation modal for sending to ALL users
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/promo-campaigns", {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        campaigns?: PromoCampaign[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "تعذر تحميل سجل الحملات.");
      setCampaigns(json.campaigns ?? []);
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تحميل سجل الحملات."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/promo-campaigns", { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as {
          campaigns?: PromoCampaign[];
          error?: string;
        };
        if (!res.ok) throw new Error(json.error || "تعذر تحميل سجل الحملات.");
        if (active) setCampaigns(json.campaigns ?? []);
      })
      .catch((err) => {
        if (active) {
          setError(toSafeArabicError(err, "تعذر تحميل سجل الحملات."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function executeSend(mode: "test_self" | "send_now" | "schedule") {
    setBusy(mode);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/promo-campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          title,
          body,
          imageUrl: imageUrl.trim() || null,
          link: link.trim() || "/notifications",
          targetAudience,
          scheduledAt: mode === "schedule" ? scheduledAt : null,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        result?: {
          created: boolean;
          fcmSent: boolean;
          pushSuccessCount: number;
          pushFailureCount: number;
          invalidTokensRemoved: number;
          error?: string;
        };
        campaign?: PromoCampaign;
      };
      if (!res.ok) throw new Error(json.error || "تعذر تنفيذ الإرسال.");

      if (mode === "test_self" && json.result) {
        setNotice(
          `تم إرسال الإشعار التجريبي للمدير: داخل المركز (${json.result.created ? "تم الحفظ" : "مكرر"}) · Push (${json.result.pushSuccessCount} ناجح / ${json.result.pushFailureCount} فاشل${json.result.error ? ` — ${json.result.error}` : ""}).`
        );
      } else if (mode === "schedule") {
        setNotice("تمت جدولة الحملة الترويجية بنجاح.");
        setTitle("");
        setBody("");
        setImageUrl("");
        setScheduledAt("");
      } else if (json.campaign) {
        setNotice(
          `تم إرسال الحملة إلى ${json.campaign.targetedCount} مستخدم (مركز الإشعارات: ${json.campaign.inAppSentCount} · Push ناجح: ${json.campaign.pushSuccessCount} · فاشل: ${json.campaign.pushFailureCount} · رموز منظّفة: ${json.campaign.invalidTokensRemoved}).`
        );
        setTitle("");
        setBody("");
        setImageUrl("");
      }
      await loadCampaigns();
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تنفيذ الطلب."));
    } finally {
      setBusy(null);
      setConfirmAllOpen(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (sendMode === "send_now" && targetAudience === "all") {
      setConfirmAllOpen(true);
      return;
    }
    void executeSend(sendMode);
  }

  async function handleCampaignAction(
    id: string,
    action: "cancel" | "send_now"
  ) {
    setBusy(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/promo-campaigns/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر تنفيذ العملية.");
      setNotice(
        action === "cancel"
          ? "تم إلغاء الحملة المجدولة."
          : "تم إرسال الحملة المجدولة فوراً."
      );
      await loadCampaigns();
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تنفيذ العملية."));
    } finally {
      setBusy(null);
    }
  }

  async function handleRunDueCronNow() {
    setBusy("cron");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/cron/promo-campaigns", {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        processed?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "تعذر تشغيل المجدول.");
      setNotice(`تم فحص الحملات المجدولة المستحقة: نُفّذت ${json.processed ?? 0} حملة.`);
      await loadCampaigns();
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تشغيل المجدول."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <FcmPermissionCard />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Form */}
        <Card className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-gold" />
              <h2 className="text-base font-bold text-ink">
                إنشاء إشعار ترويجي جديد
              </h2>
            </div>
            <Badge tone="gold">FCM + مركز الإشعارات</Badge>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                عنوان الإشعار *
              </label>
              <Input
                required
                placeholder="مثال: عروض جديدة في حي الحسين بكربلاء"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                نص الرسالة *
              </label>
              <Textarea
                required
                placeholder="اكتب محتوى الإشعار الترويجي بوضوح..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  الرابط الداخلي (اختياري)
                </label>
                <Input
                  dir="ltr"
                  placeholder="/properties"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  الفئة المستهدفة
                </label>
                <Select
                  value={targetAudience}
                  onChange={(e) =>
                    setTargetAudience(e.target.value as PromoTargetAudience)
                  }
                >
                  {Object.entries(AUDIENCE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-ink-secondary">
                صورة اختيارية للإشعار
              </label>
              <CloudinaryUploadField
                purpose="property"
                label="رفع صورة الحملة إلى Cloudinary (اختياري)"
                onUploaded={(asset) => setImageUrl(asset.secureUrl)}
              />
              <Input
                dir="ltr"
                placeholder="أو الصق رابط HTTPS للصورة (اختياري)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  توقيت الإرسال
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSendMode("send_now")}
                    className={cn(
                      "rounded-2xl border py-2 text-xs font-semibold cursor-pointer",
                      sendMode === "send_now"
                        ? "border-gold bg-gold-soft text-ink"
                        : "border-line bg-surface text-ink-secondary"
                    )}
                  >
                    إرسال فوري
                  </button>
                  <button
                    type="button"
                    onClick={() => setSendMode("schedule")}
                    className={cn(
                      "rounded-2xl border py-2 text-xs font-semibold cursor-pointer",
                      sendMode === "schedule"
                        ? "border-gold bg-gold-soft text-ink"
                        : "border-line bg-surface text-ink-secondary"
                    )}
                  >
                    جدولة لاحقة
                  </button>
                </div>
              </div>

              {sendMode === "schedule" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">
                    تاريخ ووقت الجدولة *
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    dir="ltr"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                </div>
              ) : null}
            </div>

            {error ? (
              <div className="rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            ) : null}

            {notice ? (
              <div className="flex items-start gap-2 rounded-2xl bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            ) : null}

            {confirmAllOpen ? (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
                <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    تأكيد الإرسال: سيتم إرسال هذه الحملة الترويجية فوراً إلى{" "}
                    <strong>جميع المستخدمين النشطين</strong>. هل تريد المتابعة؟
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={busy === "send_now"}
                    onClick={() => void executeSend("send_now")}
                  >
                    {busy === "send_now" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    <span>نعم، إرسال للجميع</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmAllOpen(false)}
                  >
                    تراجع
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={busy !== null}
              >
                {busy === "send_now" || busy === "schedule" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : sendMode === "schedule" ? (
                  <CalendarClock className="h-4 w-4" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>
                  {sendMode === "schedule"
                    ? "حفظ وجدولة الحملة"
                    : "إرسال الحملة الآن"}
                </span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy !== null || !title.trim() || !body.trim()}
                onClick={() => void executeSend("test_self")}
              >
                {busy === "test_self" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FlaskConical className="h-4 w-4 text-gold" />
                )}
                <span>إرسال تجريبي للمدير</span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Live Preview */}
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-gold" />
            <h3 className="text-sm font-bold text-ink">معاينة الإشعار</h3>
          </div>

          <div className="rounded-3xl border border-line bg-surface-muted/60 p-4 space-y-3">
            <div className="flex items-center justify-between text-[11px] text-ink-muted">
              <span className="font-semibold text-gold">مُلك · الآن</span>
              <span>{AUDIENCE_LABELS[targetAudience]}</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-ink">
                {title.trim() || "عنوان الإشعار الترويجي"}
              </p>
              <p className="text-xs leading-relaxed text-ink-secondary">
                {body.trim() || "سيظهر نص الرسالة الترويجية هنا كما سيصل للمستخدم."}
              </p>
            </div>
            {imageUrl.trim().startsWith("https://") ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={imageUrl.trim()}
                alt="معاينة صورة الحملة"
                className="h-36 w-full rounded-2xl border border-line object-cover"
              />
            ) : null}
            <p className="text-[11px] text-ink-muted" dir="ltr">
              {link || "/notifications"}
            </p>
          </div>

          <p className="text-[11px] leading-relaxed text-ink-muted">
            يُحفظ الإشعار في مركز الإشعارات داخل Firestore، ويُرسل Push فقط
            للأجهزة التي فعّلت الإشعارات ولديها FCM Token صالح، مع تنظيف الرموز
            منتهية الصلاحية تلقائياً.
          </p>
        </Card>
      </div>

      {/* Campaign History */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            سجل الحملات الترويجية ({campaigns.length})
          </h2>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={busy === "cron"}
              onClick={() => void handleRunDueCronNow()}
            >
              <CalendarClock className="h-3.5 w-3.5 text-gold" />
              <span>فحص المجدولة الآن</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={loading}
              onClick={() => void loadCampaigns()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {campaigns.length === 0 ? (
          <EmptyState
            icon={<Megaphone className="h-6 w-6" />}
            title="لا توجد حملات ترويجية بعد"
            description="أنشئ حملة جديدة من النموذج أعلاه لإرسالها فوراً أو جدولتها."
          />
        ) : (
          <div className="space-y-3">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-line p-4 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">{c.title}</span>
                    <Badge tone="navy">{AUDIENCE_LABELS[c.targetAudience]}</Badge>
                    <Badge
                      tone={
                        c.status === "sent"
                          ? "success"
                          : c.status === "failed" || c.status === "cancelled"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {c.status}
                    </Badge>
                  </div>
                  <span className="text-ink-muted">
                    {c.sentAt
                      ? `أُرسلت: ${formatArabicDate(c.sentAt)}`
                      : c.scheduledAt
                        ? `مجدولة: ${formatArabicDate(c.scheduledAt)}`
                        : formatArabicDate(c.createdAt)}
                  </span>
                </div>

                <p className="text-ink-secondary">{c.body}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-ink-muted">
                  <span>
                    المستهدفون: {c.targetedCount} · داخل التطبيق: {c.inAppSentCount} ·
                    Push ناجح: {c.pushSuccessCount} · فاشل: {c.pushFailureCount} ·
                    رموز منظّفة: {c.invalidTokensRemoved}
                  </span>

                  {c.status === "scheduled" ? (
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busy === c.id}
                        onClick={() => void handleCampaignAction(c.id, "send_now")}
                      >
                        إرسال الآن
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy === c.id}
                        onClick={() => void handleCampaignAction(c.id, "cancel")}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>إلغاء</span>
                      </Button>
                    </div>
                  ) : null}
                </div>

                {c.errorSummary ? (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400">
                    أخطاء: {c.errorSummary}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
