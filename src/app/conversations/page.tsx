"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, MessageSquare, PlusCircle, UserCircle2 } from "lucide-react";
import { cn, formatArabicDate } from "@/lib/utils";
import { toSafeArabicError } from "@/lib/errors";
import type { Conversation } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

interface EnrichedConversation extends Conversation {
  unreadCount?: number;
  otherParty?: {
    uid: string;
    displayName: string;
    photoURL: string | null;
    role: string;
  };
}

export default function ConversationsPage() {
  const router = useRouter();
  const { loading: authLoading, profile } = useAuth();
  const [conversations, setConversations] = useState<EnrichedConversation[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loading = Boolean(profile && loadedUid !== profile.uid);

  useEffect(() => {
    if (authLoading || !profile) return;
    let active = true;
    fetch("/api/conversations", { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as {
          conversations?: EnrichedConversation[];
          error?: string;
        };
        if (!res.ok) throw new Error(json.error || "تعذر تحميل المحادثات.");
        if (active) setConversations(json.conversations ?? []);
      })
      .catch((err) => {
        if (active) {
          setError(toSafeArabicError(err, "تعذر تحميل المحادثات."));
        }
      })
      .finally(() => {
        if (active) setLoadedUid(profile.uid);
      });
    return () => {
      active = false;
    };
  }, [authLoading, profile]);

  async function handleStartSupportChat() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: null,
          initialMessage: "مرحباً إدارة مُلك، لدي استفسار.",
        }),
      });
      const json = (await res.json()) as {
        conversation?: Conversation;
        error?: string;
      };
      if (!res.ok || !json.conversation) {
        throw new Error(json.error || "تعذر بدء المحادثة.");
      }
      router.push(`/conversations/${json.conversation.id}`);
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر بدء المحادثة."));
    } finally {
      setCreating(false);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 pb-24 space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-3xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 pb-24">
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="سجّل الدخول لعرض محادثاتك"
          description="يمكنك مراسلة المكاتب العقارية المعتمدة وإدارة مُلك مباشرة من هنا."
          action={
            <Link href="/auth/login">
              <Button variant="primary">تسجيل الدخول</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 pb-24 md:pb-14 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">المحادثات والاستفسارات</h1>
          <p className="text-xs text-ink-secondary">
            تواصل مباشر مع إدارة مُلك والمكاتب العقارية المعتمدة
          </p>
        </div>
        {profile.role !== "super_admin" ? (
          <Button
            size="sm"
            variant="primary"
            disabled={creating}
            onClick={() => void handleStartSupportChat()}
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PlusCircle className="h-4 w-4" />
            )}
            <span>مراسلة الإدارة</span>
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {conversations.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="لا توجد محادثات بعد"
          description="افتح أي عقار واضغط على «مراسلة داخل المنصة» أو راسل إدارة مُلك مباشرة."
          action={
            <Link href="/properties">
              <Button variant="secondary" size="sm">
                تصفح العقارات
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {conversations.map((conv) => {
            const unread = conv.unreadCount ?? 0;
            const otherName =
              conv.otherParty?.displayName ||
              (conv.handlerType === "office" ? "مكتب عقاري" : "إدارة مُلك");
            return (
              <Link
                key={conv.id}
                href={`/conversations/${conv.id}`}
                className="block"
              >
                <Card
                  className={cn(
                    "ios-card-interactive flex items-center justify-between gap-3",
                    unread > 0 && "border-gold/50 bg-gold-soft/20"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {conv.otherParty?.photoURL ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={conv.otherParty.photoURL}
                        alt={otherName}
                        className="h-11 w-11 shrink-0 rounded-2xl object-cover border border-line"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy text-gold">
                        <UserCircle2 className="h-6 w-6" />
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-sm font-bold text-ink">
                          {otherName}
                        </h2>
                        <Badge
                          tone={conv.handlerType === "office" ? "gold" : "navy"}
                        >
                          {conv.propertyTitle || "استفسار عام"}
                        </Badge>
                      </div>
                      <p
                        className={cn(
                          "line-clamp-1 text-xs",
                          unread > 0
                            ? "font-semibold text-ink"
                            : "text-ink-secondary"
                        )}
                      >
                        {conv.lastMessageText}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="text-[11px] text-ink-muted">
                      {formatArabicDate(conv.lastMessageAt)}
                    </span>
                    {unread > 0 ? (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-[#070E19] tabular-nums">
                        {unread}
                      </span>
                    ) : null}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
