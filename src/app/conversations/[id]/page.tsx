"use client";

import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { AlertCircle, ArrowRight, Loader2, Send, UserCircle2 } from "lucide-react";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { toSafeArabicError } from "@/lib/errors";
import { cn, formatArabicDate } from "@/lib/utils";
import type { ChatMessage, Conversation } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface OtherPartyInfo {
  uid: string;
  displayName: string;
  photoURL: string | null;
}

function ConversationDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { profile, loading: authLoading } = useAuth();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [otherParty, setOtherParty] = useState<OtherPartyInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initialScrolledRef = useRef(false);

  const isNearBottom = useCallback(() => {
    const el = listRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 110;
  }, []);

  const scrollToBottom = useCallback((smooth = true) => {
    bottomRef.current?.scrollIntoView({
      behavior: smooth ? "smooth" : "auto",
    });
  }, []);

  const fetchFromServer = useCallback(async () => {
    try {
      const res = await fetch(`/api/conversations/${id}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        conversation?: Conversation;
        otherParty?: OtherPartyInfo;
        messages?: ChatMessage[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "تعذر تحميل المحادثة.");
      }
      if (json.conversation) setConversation(json.conversation);
      if (json.otherParty) setOtherParty(json.otherParty);
      if (Array.isArray(json.messages)) {
        const shouldScroll = !initialScrolledRef.current || isNearBottom();
        setMessages(json.messages);
        if (shouldScroll) {
          initialScrolledRef.current = true;
          setTimeout(() => scrollToBottom(false), 40);
        }
      }
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر تحميل المحادثة، يرجى المحاولة مجدداً."));
    } finally {
      setLoadingChat(false);
    }
  }, [id, isNearBottom, scrollToBottom]);

  useEffect(() => {
    if (authLoading || !profile) return;
    let active = true;

    fetch(`/api/conversations/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as {
          conversation?: Conversation;
          otherParty?: OtherPartyInfo;
          messages?: ChatMessage[];
          error?: string;
        };
        if (!res.ok) throw new Error(json.error || "تعذر تحميل المحادثة.");
        if (!active) return;
        if (json.conversation) setConversation(json.conversation);
        if (json.otherParty) setOtherParty(json.otherParty);
        if (Array.isArray(json.messages)) {
          setMessages(json.messages);
          initialScrolledRef.current = true;
          setTimeout(() => scrollToBottom(false), 40);
        }
      })
      .catch((err) => {
        if (active) {
          setError(toSafeArabicError(err, "تعذر تحميل المحادثة."));
        }
      })
      .finally(() => {
        if (active) setLoadingChat(false);
      });

    // Heartbeat so recipient sees active status & avoids noisy push alerts
    const heartbeat = setInterval(() => {
      void fetch(`/api/conversations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "heartbeat" }),
      }).catch(() => {});
    }, 20000);

    // Real-time Firestore listener (no orderBy to avoid composite-index failures)
    const db = getFirebaseDb();
    let unsubMsgs: (() => void) | null = null;
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;

    if (db) {
      const msgQuery =
        profile.role === "super_admin"
          ? query(
              collection(db, COLLECTIONS.MESSAGES),
              where("conversationId", "==", id)
            )
          : query(
              collection(db, COLLECTIONS.MESSAGES),
              where("conversationId", "==", id),
              where("participantUids", "array-contains", profile.uid)
            );

      unsubMsgs = onSnapshot(
        msgQuery,
        (snap) => {
          const sorted = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as ChatMessage)
            .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
          const shouldScroll = isNearBottom();
          setMessages(sorted);
          if (shouldScroll) {
            setTimeout(() => scrollToBottom(true), 50);
          }
          void fetch(`/api/conversations/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "mark_read" }),
          }).catch(() => {});
        },
        () => {
          // If client listener fails (e.g. composite index not deployed), poll safely
          if (!fallbackTimer) {
            fallbackTimer = setInterval(() => {
              void fetchFromServer();
            }, 3500);
          }
        }
      );
    }

    return () => {
      active = false;
      clearInterval(heartbeat);
      if (fallbackTimer) clearInterval(fallbackTimer);
      unsubMsgs?.();
      void fetch(`/api/conversations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave" }),
      }).catch(() => {});
    };
  }, [authLoading, profile, id, fetchFromServer, isNearBottom, scrollToBottom]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      const json = (await res.json()) as {
        message?: ChatMessage;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "تعذر إرسال الرسالة.");
      setText("");
      if (json.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === json.message!.id)
            ? prev
            : [...prev, json.message!]
        );
      }
      setTimeout(() => scrollToBottom(true), 40);
    } catch (err) {
      setError(toSafeArabicError(err, "تعذر إرسال الرسالة، يرجى المحاولة مجدداً."));
    } finally {
      setSending(false);
    }
  }

  if (authLoading || loadingChat) {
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

      <Card className="flex flex-col h-[64vh] min-h-[400px] p-0 overflow-hidden">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          {otherParty?.photoURL ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={otherParty.photoURL}
              alt={otherParty.displayName}
              className="h-9 w-9 rounded-xl object-cover border border-line"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-gold">
              <UserCircle2 className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold text-ink">
              {otherParty?.displayName || "محادثة"}
            </h1>
            <p className="truncate text-[11px] text-ink-muted">
              {conversation?.propertyTitle || "استفسار في منصة مُلك"}
            </p>
          </div>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-3">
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
          <div className="flex items-center gap-1.5 px-4 py-1.5 text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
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
