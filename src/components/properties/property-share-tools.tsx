"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Flag,
  Loader2,
  Printer,
  Share2,
  X,
} from "lucide-react";
import { toSafeArabicError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

interface PropertyShareToolsProps {
  propertyId: string;
  propertyCode: string;
  propertyTitle: string;
}

export function PropertyShareTools({
  propertyId,
  propertyCode,
  propertyTitle,
}: PropertyShareToolsProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("بيانات أو سعر غير مطابق");
  const [details, setDetails] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const shareUrl = `https://mulk-kb.vercel.app/p/${encodeURIComponent(propertyCode)}`;
  const shareText = `${propertyTitle} (#${propertyCode}) — عقارات كربلاء المقدسة في منصة مُلك`;

  async function handlePrimaryShare() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: propertyTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported desktop context -> show custom share panel
      }
    }
    setShareOpen((v) => !v);
  }

  async function handleCopy() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function handleSubmitReport(e: FormEvent) {
    e.preventDefault();
    setReporting(true);
    setReportMsg(null);
    try {
      const res = await fetch(`/api/properties/${propertyId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, details }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر إرسال البلاغ.");
      setReportMsg("تم استلام بلاغك بنجاح وستراجعه إدارة مُلك.");
      setDetails("");
      setTimeout(() => {
        setReportOpen(false);
        setReportMsg(null);
      }, 1500);
    } catch (err) {
      setReportMsg(toSafeArabicError(err, "تعذر إرسال البلاغ، يرجى المحاولة لاحقاً."));
    } finally {
      setReporting(false);
    }
  }

  return (
    <div className="relative flex flex-wrap items-center gap-2 print:hidden">
      <Button type="button" variant="secondary" size="sm" onClick={handlePrimaryShare}>
        <Share2 className="h-3.5 w-3.5 text-gold" />
        <span>مشاركة</span>
      </Button>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={handleCopy}
        title="نسخ الرابط المختصر الثابت"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-500" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-gold" />
        )}
        <span>{copied ? "تم النسخ" : "نسخ الرابط"}</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => typeof window !== "undefined" && window.print()}
        title="طباعة صفحة العقار"
      >
        <Printer className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">طباعة</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setReportOpen(true)}
        title="الإبلاغ عن العقار"
      >
        <Flag className="h-3.5 w-3.5 text-rose-500" />
        <span className="hidden sm:inline">إبلاغ</span>
      </Button>

      {shareOpen ? (
        <div className="absolute left-0 top-11 z-20 w-64 rounded-2xl border border-line bg-surface p-3 shadow-xl space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-ink">
            <span>مشاركة رابط العقار</span>
            <button
              type="button"
              onClick={() => setShareOpen(false)}
              className="text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`}
            target="_blank"
            rel="noreferrer"
            className="block rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
          >
            مشاركة عبر WhatsApp
          </a>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noreferrer"
            className="block rounded-xl bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-500/20"
          >
            مشاركة عبر Facebook
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="w-full text-right rounded-xl bg-surface-muted px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-muted/80 cursor-pointer"
          >
            {copied ? "تم نسخ الرابط!" : "نسخ الرابط الثابت (/p/...)"}
          </button>
        </div>
      ) : null}

      {reportOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-ink">الإبلاغ عن إعلان عقاري</h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded-xl p-1 text-ink-muted hover:bg-surface-muted cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitReport} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  سبب البلاغ
                </label>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  تفاصيل إضافية (اختياري)
                </label>
                <Textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="اشرح الملاحظة باختصار لتسهيل المراجعة..."
                />
              </div>
              {reportMsg ? (
                <p className="rounded-xl bg-surface-muted p-2.5 text-xs text-ink">
                  {reportMsg}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setReportOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={reporting}>
                  {reporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>إرسال البلاغ</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
