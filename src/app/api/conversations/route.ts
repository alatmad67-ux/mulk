import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/security/rate-limit";
import type { Conversation, PropertyListing, UserProfile } from "@/types/domain";

async function findSuperAdminUid(
  db: FirebaseFirestore.Firestore
): Promise<string | null> {
  const snap = await db
    .collection(COLLECTIONS.USERS)
    .where("role", "==", "super_admin")
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0].id;
}

export async function GET() {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices()!;
  const snap =
    auth.user.profile.role === "super_admin"
      ? await admin.db.collection(COLLECTIONS.CONVERSATIONS).limit(100).get()
      : await admin.db
          .collection(COLLECTIONS.CONVERSATIONS)
          .where("participantUids", "array-contains", auth.user.uid)
          .limit(100)
          .get();

  const rawConversations = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Conversation)
    .sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""));

  // Gather unique other-party UIDs to enrich display names & avatars
  const otherUids = Array.from(
    new Set(
      rawConversations
        .map(
          (c) =>
            c.participantUids.find((u) => u !== auth.user.uid) ?? c.handlerUid
        )
        .filter(Boolean)
    )
  ).slice(0, 60);

  const userMap = new Map<string, Partial<UserProfile>>();
  await Promise.all(
    otherUids.map(async (uid) => {
      const uSnap = await admin.db.collection(COLLECTIONS.USERS).doc(uid).get();
      if (uSnap.exists) {
        const u = uSnap.data() as UserProfile;
        userMap.set(uid, {
          uid,
          displayName: u.displayName,
          photoURL: u.photoURL ?? null,
          role: u.role,
        });
      }
    })
  );

  const conversations = rawConversations.map((c) => {
    const otherUid =
      c.participantUids.find((u) => u !== auth.user.uid) ?? c.handlerUid;
    const other = userMap.get(otherUid);
    return {
      ...c,
      unreadCount: c.unreadCounts?.[auth.user.uid] ?? 0,
      otherParty: {
        uid: otherUid,
        displayName:
          other?.displayName ??
          (c.handlerType === "office" ? "مكتب عقاري" : "إدارة مُلك"),
        photoURL: other?.photoURL ?? null,
        role: other?.role ?? (c.handlerType === "office" ? "office" : "super_admin"),
      },
    };
  });

  return NextResponse.json({ conversations });
}

export async function POST(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit({
    key: `conversations:create:${auth.user.uid}`,
    limit: 20,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  let body: { propertyId?: unknown; initialMessage?: unknown };
  try {
    body = (await request.json()) as {
      propertyId?: unknown;
      initialMessage?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const propertyId =
    typeof body.propertyId === "string" && body.propertyId.trim()
      ? body.propertyId.trim()
      : null;
  const initialMessage =
    typeof body.initialMessage === "string"
      ? body.initialMessage.trim().slice(0, 1500)
      : "";

  let propertyTitle: string | null = null;
  let handlerType: "admin" | "office" = "admin";
  let handlerUid: string | null = null;
  let officeId: string | null = null;

  if (propertyId) {
    const propSnap = await admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .doc(propertyId)
      .get();
    if (!propSnap.exists) {
      return NextResponse.json({ error: "العقار غير موجود." }, { status: 404 });
    }
    const prop = propSnap.data() as PropertyListing;
    propertyTitle = prop.title;
    if (!prop.managedByAdmin && prop.ownerRole === "office" && prop.officeId) {
      handlerType = "office";
      handlerUid = prop.ownerUid;
      officeId = prop.officeId;
    } else {
      handlerType = "admin";
      handlerUid = await findSuperAdminUid(admin.db);
    }
  } else {
    handlerType = "admin";
    handlerUid = await findSuperAdminUid(admin.db);
  }

  if (!handlerUid) {
    return NextResponse.json(
      { error: "لم يتم تفعيل حساب المدير العام لاستقبال المحادثات بعد." },
      { status: 503 }
    );
  }

  const customerUid = auth.user.uid;
  const participantUids = Array.from(new Set([customerUid, handlerUid]));

  const existingSnap = await admin.db
    .collection(COLLECTIONS.CONVERSATIONS)
    .where("customerUid", "==", customerUid)
    .limit(30)
    .get();

  const matchedExisting = existingSnap.docs.find((d) => {
    const data = d.data() as Conversation;
    return (
      (data.propertyId ?? null) === propertyId && data.handlerUid === handlerUid
    );
  });

  const nowIso = new Date().toISOString();

  if (matchedExisting) {
    if (initialMessage) {
      const msgRef = await admin.db.collection(COLLECTIONS.MESSAGES).add({
        conversationId: matchedExisting.id,
        participantUids,
        senderUid: customerUid,
        senderRole: auth.user.profile.role,
        body: initialMessage,
        createdAt: nowIso,
      });
      await matchedExisting.ref.update({
        lastMessageText: initialMessage,
        lastMessageAt: nowIso,
        lastSenderUid: customerUid,
        [`unreadCounts.${handlerUid}`]: FieldValue.increment(1),
        updatedAt: nowIso,
      });
      if (handlerUid !== customerUid) {
        await dispatchNotification({
          recipientUid: handlerUid,
          eventType: "new_message",
          title: `رسالة من ${auth.user.profile.displayName}`,
          body: initialMessage.slice(0, 120),
          link: `/conversations/${matchedExisting.id}`,
          dedupeKey: `msg_${msgRef.id}_${handlerUid}`,
        }).catch(() => {});
      }
    }
    return NextResponse.json({
      ok: true,
      conversation: {
        id: matchedExisting.id,
        ...(matchedExisting.data() as Omit<Conversation, "id">),
      },
    });
  }

  const convRef = admin.db.collection(COLLECTIONS.CONVERSATIONS).doc();
  const newConv: Omit<Conversation, "id"> = {
    propertyId,
    propertyTitle,
    participantUids,
    customerUid,
    handlerUid,
    handlerType,
    officeId,
    lastMessageText:
      initialMessage ||
      (propertyTitle
        ? `استفسار حول: ${propertyTitle}`
        : "محادثة جديدة مع إدارة مُلك"),
    lastMessageAt: nowIso,
    lastSenderUid: customerUid,
    unreadCounts:
      handlerUid !== customerUid ? { [handlerUid]: 1, [customerUid]: 0 } : {},
    createdByUid: customerUid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await convRef.set(newConv);

  let msgId = convRef.id;
  if (initialMessage) {
    const msgRef = await admin.db.collection(COLLECTIONS.MESSAGES).add({
      conversationId: convRef.id,
      participantUids,
      senderUid: customerUid,
      senderRole: auth.user.profile.role,
      body: initialMessage,
      createdAt: nowIso,
    });
    msgId = msgRef.id;
  }

  if (handlerUid !== customerUid) {
    await dispatchNotification({
      recipientUid: handlerUid,
      eventType: "new_message",
      title: "رسالة جديدة في منصة مُلك",
      body:
        initialMessage ||
        `استفسار جديد من ${auth.user.profile.displayName}${propertyTitle ? ` حول ${propertyTitle}` : ""}.`,
      link: `/conversations/${convRef.id}`,
      dedupeKey: `conv_new_${convRef.id}_${msgId}`,
    }).catch(() => {});
  }

  return NextResponse.json(
    { ok: true, conversation: { id: convRef.id, ...newConv } },
    { status: 201 }
  );
}
