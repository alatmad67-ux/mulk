import { NextResponse } from "next/server";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import type { Conversation, PropertyListing } from "@/types/domain";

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
      ? await admin.db
          .collection(COLLECTIONS.CONVERSATIONS)
          .orderBy("lastMessageAt", "desc")
          .limit(60)
          .get()
      : await admin.db
          .collection(COLLECTIONS.CONVERSATIONS)
          .where("participantUids", "array-contains", auth.user.uid)
          .orderBy("lastMessageAt", "desc")
          .limit(60)
          .get();

  const conversations = snap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as Conversation
  );

  return NextResponse.json({ conversations });
}

export async function POST(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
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

  // Reuse existing conversation if present
  const existingSnap = await admin.db
    .collection(COLLECTIONS.CONVERSATIONS)
    .where("customerUid", "==", customerUid)
    .where("propertyId", "==", propertyId)
    .limit(5)
    .get();

  const matchedExisting = existingSnap.docs.find((d) => {
    const data = d.data() as Conversation;
    return data.handlerUid === handlerUid;
  });

  const nowIso = new Date().toISOString();

  if (matchedExisting) {
    if (initialMessage) {
      await admin.db.collection(COLLECTIONS.MESSAGES).add({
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
        updatedAt: nowIso,
      });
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
    createdByUid: customerUid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await convRef.set(newConv);

  if (initialMessage) {
    await admin.db.collection(COLLECTIONS.MESSAGES).add({
      conversationId: convRef.id,
      participantUids,
      senderUid: customerUid,
      senderRole: auth.user.profile.role,
      body: initialMessage,
      createdAt: nowIso,
    });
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
      dedupeKey: `conv_new_${convRef.id}`,
    });
  }

  return NextResponse.json(
    { ok: true, conversation: { id: convRef.id, ...newConv } },
    { status: 201 }
  );
}
