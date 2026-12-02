"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MessageSquare, PlusCircle } from "lucide-react";
import { formatArabicDate } from "@/lib/utils";
import type { Conversation } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function ConversationsPage() {
  const router = useRouter();
  const { loading: authLoading, profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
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
          conversations?: Conversation[];
          error?: string;
        };
        if (!res.ok) throw new Error(json.error || "تعذر تحميل المحادثات.");
        if (active) setConversations(json.conversations ?? []);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "تعذر التحميل.");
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
      setError(err instanceof Error ? err.message : "تعذر بدء المحادثة.");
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
        <div className="rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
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
          {conversations.map((conv) => (
            <Link key={conv.id} href={`/conversations/${conv.id}`} className="block">
              <Card className="ios-card-interactive flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-sm font-bold text-ink">
                      {conv.propertyTitle || "محادثة مع إدارة مُلك"}
                    </h2>
                    <Badge tone={conv.handlerType === "office" ? "gold" : "navy"}>
                      {conv.handlerType === "office" ? "مكتب عقاري" : "إدارة مُلك"}
                    </Badge>
                  </div>
                  <p className="line-clamp-1 text-xs text-ink-secondary">
                    {conv.lastMessageText}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-ink-muted">
                  {formatArabicDate(conv.lastMessageAt)}
                </span>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
