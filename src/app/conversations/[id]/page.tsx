"use client";

import { Suspense, use, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { ArrowRight, Loader2, Send } from "lucide-react";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { cn, formatArabicDate } from "@/lib/utils";
import type { ChatMessage, Conversation } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function ConversationDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { profile, loading: authLoading } = useAuth();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db || !profile) return;

    const unsubConv = onSnapshot(
      doc(db, COLLECTIONS.CONVERSATIONS, id),
      (snap) => {
        if (snap.exists()) {
          setConversation({ id: snap.id, ...snap.data() } as Conversation);
        }
      },
      () => {}
    );

    const msgQuery =
      profile.role === "super_admin"
        ? query(
            collection(db, COLLECTIONS.MESSAGES),
            where("conversationId", "==", id),
            orderBy("createdAt", "asc")
          )
        : query(
            collection(db, COLLECTIONS.MESSAGES),
            where("conversationId", "==", id),
            where("participantUids", "array-contains", profile.uid),
            orderBy("createdAt", "asc")
          );

    const unsubMsgs = onSnapshot(
      msgQuery,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ChatMessage)
        );
        setTimeout(() => {
          bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 50);
      },
      () => {}
    );

    return () => {
      unsubConv();
      unsubMsgs();
    };
  }, [id, profile]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر إرسال الرسالة.");
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر الإرسال.");
    } finally {
      setSending(false);
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 pb-24">
        <div className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 pb-24">
        <Card className="space-y-3 text-center">
          <p className="text-sm font-semibold text-ink">
            يرجى تسجيل الدخول لعرض المحادثة.
          </p>
          <Link href="/auth/login">
            <Button variant="primary">تسجيل الدخول</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-4 py-6 sm:px-6 pb-24 md:pb-10 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/conversations"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
        >
          <ArrowRight className="h-4 w-4" />
          <span>المحادثات</span>
        </Link>
        {conversation?.propertyId ? (
          <Link
            href={`/properties/${conversation.propertyId}`}
            className="text-xs font-semibold text-gold hover:underline truncate max-w-[220px]"
          >
            {conversation.propertyTitle || "عرض العقار"}
          </Link>
        ) : null}
      </div>

      <Card className="flex flex-col h-[62vh] min-h-[380px] p-0 overflow-hidden">
        <div className="border-b border-line px-4 py-3">
          <h1 className="text-sm font-bold text-ink">
            {conversation?.propertyTitle || "محادثة مع إدارة مُلك"}
          </h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <p className="py-10 text-center text-xs text-ink-muted">
              ابدأ المحادثة بكتابة رسالتك أدناه.
            </p>
          ) : (
            messages.map((msg) => {
              const mine = msg.senderUid === profile.uid;
              return (
                <div
                  key={msg.id}
                  className={cn("flex flex-col", mine ? "items-start" : "items-end")}
                >
                  <div
                    className={cn(
                      "max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                      mine
                        ? "bg-navy text-white dark:bg-gold dark:text-[#070E19]"
                        : "bg-surface-muted text-ink"
                    )}
                  >
                    <p className="whitespace-pre-line">{msg.body}</p>
                    <p
                      className={cn(
                        "mt-1 text-[10px]",
                        mine
                          ? "text-white/70 dark:text-black/60"
                          : "text-ink-muted"
                      )}
                    >
                      {formatArabicDate(msg.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {error ? (
          <p className="px-4 py-1 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : null}

        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-line p-3"
        >
          <Input
            placeholder="اكتب رسالتك هنا..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={sending || !text.trim()}
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default function ConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-10 pb-24">
          <div className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
        </div>
      }
    >
      <ConversationDetailContent params={params} />
    </Suspense>
  );
}
