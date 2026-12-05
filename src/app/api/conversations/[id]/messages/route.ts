import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/security/rate-limit";
import type { ChatMessage, Conversation } from "@/types/domain";

const ACTIVE_VIEWER_WINDOW_MS = 30_000;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit({
    key: `messages:send:${auth.user.uid}`,
    limit: 40,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  const { id } = await context.params;
  let body: { text?: unknown };
  try {
    body = (await request.json()) as { text?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim().slice(0, 2000) : "";
  if (!text) {
    return NextResponse.json({ error: "نص الرسالة مطلوب." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const convRef = admin.db.collection(COLLECTIONS.CONVERSATIONS).doc(id);
  const convSnap = await convRef.get();
  if (!convSnap.exists) {
    return NextResponse.json({ error: "المحادثة غير موجودة." }, { status: 404 });
  }

  const conv = { id: convSnap.id, ...convSnap.data() } as Conversation;
  const isParticipant = conv.participantUids.includes(auth.user.uid);
  const isAdmin = auth.user.profile.role === "super_admin";

  if (!isParticipant && !isAdmin) {
    return NextResponse.json(
      { error: "غير مصرح لك بالإرسال في هذه المحادثة." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  const msgRef = admin.db.collection(COLLECTIONS.MESSAGES).doc();
  const message: Omit<ChatMessage, "id"> = {
    conversationId: id,
    participantUids: conv.participantUids,
    senderUid: auth.user.uid,
    senderRole: auth.user.profile.role,
    body: text,
    createdAt: nowIso,
  };

  const recipients = conv.participantUids.filter((u) => u !== auth.user.uid);
  const convUpdates: Record<string, unknown> = {
    lastMessageText: text,
    lastMessageAt: nowIso,
    lastSenderUid: auth.user.uid,
    [`unreadCounts.${auth.user.uid}`]: 0,
    [`activeViewers.${auth.user.uid}`]: nowIso,
    updatedAt: nowIso,
  };
  for (const rUid of recipients) {
    convUpdates[`unreadCounts.${rUid}`] = FieldValue.increment(1);
  }

  // Primary operation: persist message & conversation update
  await Promise.all([msgRef.set(message), convRef.update(convUpdates)]);

  // Secondary operation: notify recipients who are NOT actively viewing this chat
  const nowMs = Date.now();
  await Promise.allSettled(
    recipients.map(async (recipientUid) => {
      const lastViewedIso = conv.activeViewers?.[recipientUid];
      const lastViewedMs = lastViewedIso ? Date.parse(lastViewedIso) : 0;
      if (lastViewedMs && nowMs - lastViewedMs < ACTIVE_VIEWER_WINDOW_MS) {
        return;
      }
      await dispatchNotification({
        recipientUid,
        eventType: "new_message",
        title: `رسالة من ${auth.user.profile.displayName}`,
        body: text.slice(0, 120),
        link: `/conversations/${id}`,
        dedupeKey: `msg_${msgRef.id}_${recipientUid}`,
      });
    })
  );

  return NextResponse.json(
    { ok: true, message: { id: msgRef.id, ...message } },
    { status: 201 }
  );
}
