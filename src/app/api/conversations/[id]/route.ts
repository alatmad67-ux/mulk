import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { ChatMessage, Conversation, UserProfile } from "@/types/domain";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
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
      { error: "غير مصرح لك بالوصول إلى هذه المحادثة." },
      { status: 403 }
    );
  }

  const msgsSnap = await admin.db
    .collection(COLLECTIONS.MESSAGES)
    .where("conversationId", "==", id)
    .get();

  const messages = msgsSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as ChatMessage)
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));

  const otherUid =
    conv.participantUids.find((u) => u !== auth.user.uid) ?? conv.handlerUid;
  let otherParty = {
    uid: otherUid,
    displayName: conv.handlerType === "office" ? "مكتب عقاري" : "إدارة مُلك",
    photoURL: null as string | null,
  };

  if (otherUid) {
    const uSnap = await admin.db.collection(COLLECTIONS.USERS).doc(otherUid).get();
    if (uSnap.exists) {
      const u = uSnap.data() as UserProfile;
      otherParty = {
        uid: otherUid,
        displayName: u.displayName,
        photoURL: u.photoURL ?? null,
      };
    }
  }

  const nowIso = new Date().toISOString();
  await convRef
    .update({
      [`unreadCounts.${auth.user.uid}`]: 0,
      [`activeViewers.${auth.user.uid}`]: nowIso,
    })
    .catch(() => {});

  return NextResponse.json({
    conversation: conv,
    otherParty,
    messages,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  let body: { action?: unknown };
  try {
    body = (await request.json()) as { action?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const convRef = admin.db.collection(COLLECTIONS.CONVERSATIONS).doc(id);
  const convSnap = await convRef.get();
  if (!convSnap.exists) {
    return NextResponse.json({ error: "المحادثة غير موجودة." }, { status: 404 });
  }

  const conv = convSnap.data() as Conversation;
  if (
    !conv.participantUids.includes(auth.user.uid) &&
    auth.user.profile.role !== "super_admin"
  ) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  }

  if (body.action === "leave") {
    await convRef
      .update({
        [`activeViewers.${auth.user.uid}`]: FieldValue.delete(),
      })
      .catch(() => {});
  } else {
    await convRef
      .update({
        [`unreadCounts.${auth.user.uid}`]: 0,
        [`activeViewers.${auth.user.uid}`]: new Date().toISOString(),
      })
      .catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
