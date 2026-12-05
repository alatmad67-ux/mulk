"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  Heart,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toSafeArabicError } from "@/lib/errors";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";

interface PropertyDetailActionsProps {
  propertyId: string;
  propertyTitle: string;
}

export function PropertyDetailActions({
  propertyId,
  propertyTitle,
}: PropertyDetailActionsProps) {
  const router = useRouter();
  const { profile } = useAuth();
  const [favorited, setFavorited] = useState(false);
  const [favBusy, setFavBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [showViewing, setShowViewing] = useState(false);
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredSlot, setPreferredSlot] = useState("صباحاً (10:00 - 12:00)");
  const [notes, setNotes] = useState("");
  const [viewingBusy, setViewingBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Increment view count safely once per page visit
    void fetch(`/api/properties/${propertyId}/view`, { method: "POST" }).catch(
      () => {}
    );
  }, [propertyId]);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    fetch("/api/favorites", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { propertyIds?: string[] }) => {
        if (active && Array.isArray(data.propertyIds)) {
          setFavorited(data.propertyIds.includes(propertyId));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile, propertyId]);

  async function handleToggleFavorite() {
    if (!profile) {
      router.push("/auth/login");
      return;
    }
    setFavBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId }),
      });
      const json = (await res.json()) as { favorited?: boolean; error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر تحديث المفضلة.");
      setFavorited(Boolean(json.favorited));
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تحديث المفضلة."));
    } finally {
      setFavBusy(false);
    }
  }

  async function handleStartChat() {
    if (!profile) {
      router.push("/auth/login");
      return;
    }
    setChatBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          initialMessage: `مرحباً، أستفسر عن العقار: ${propertyTitle}`,
        }),
      });
      const json = (await res.json()) as {
        conversation?: { id: string };
        error?: string;
      };
      if (!res.ok || !json.conversation?.id) {
        throw new Error(json.error || "تعذر فتح المحادثة.");
      }
      router.push(`/conversations/${json.conversation.id}`);
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر فتح المحادثة."));
    } finally {
      setChatBusy(false);
    }
  }

  async function handleBookViewing(e: FormEvent) {
    e.preventDefault();
    if (!profile) {
      router.push("/auth/login");
      return;
    }
    setViewingBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/viewings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          preferredDate,
          preferredSlot,
          notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر إرسال طلب المعاينة.");
      setFeedback("تم تسجيل طلب المعاينة بنجاح وسيتم تأكيده قريباً.");
      setShowViewing(false);
      setPreferredDate("");
      setNotes("");
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر إرسال طلب المعاينة."));
    } finally {
      setViewingBusy(false);
    }
  }

  return (
    <div className="space-y-3 pt-2">
      <div className="flex gap-2">
        <Button
          type="button"
          variant="primary"
          className="flex-1"
          onClick={() => {
            if (!profile) {
              router.push("/auth/login");
              return;
            }
            setShowViewing((s) => !s);
          }}
        >
          <CalendarClock className="h-4 w-4" />
          <span>حجز موعد معاينة</span>
        </Button>

        <Button
          type="button"
          variant="secondary"
          disabled={favBusy}
          onClick={() => void handleToggleFavorite()}
          aria-label="حفظ في المفضلة"
        >
          <Heart
            className={cn(
              "h-4 w-4",
              favorited ? "fill-rose-500 text-rose-500" : "text-ink-secondary"
            )}
          />
        </Button>
      </div>

      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={chatBusy}
        onClick={() => void handleStartChat()}
      >
        {chatBusy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <MessageSquare className="h-4 w-4" />
        )}
        <span>مراسلة داخل المنصة</span>
      </Button>

      {feedback ? (
        <p className="flex items-center gap-1.5 rounded-2xl bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </p>
      ) : null}

      {error ? (
        <p className="rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      {showViewing ? (
        <form
          onSubmit={handleBookViewing}
          className="space-y-3 rounded-2xl border border-line bg-surface-muted/50 p-3.5"
        >
          <p className="text-xs font-bold text-ink">تحديد موعد المعاينة</p>
          <Input
            type="date"
            required
            dir="ltr"
            value={preferredDate}
            onChange={(e) => setPreferredDate(e.target.value)}
          />
          <Select
            value={preferredSlot}
            onChange={(e) => setPreferredSlot(e.target.value)}
          >
            <option value="صباحاً (10:00 - 12:00)">صباحاً (10:00 - 12:00)</option>
            <option value="ظهراً (12:00 - 03:00)">ظهراً (12:00 - 03:00)</option>
            <option value="عصراً (03:00 - 06:00)">عصراً (03:00 - 06:00)</option>
            <option value="مساءً (06:00 - 09:00)">مساءً (06:00 - 09:00)</option>
          </Select>
          <Textarea
            placeholder="ملاحظات إضافية..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="w-full"
            disabled={viewingBusy}
          >
            {viewingBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>إرسال طلب المعاينة</span>
          </Button>
        </form>
      ) : null}
    </div>
  );
}
