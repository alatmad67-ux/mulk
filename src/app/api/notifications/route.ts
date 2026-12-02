import { NextResponse } from "next/server";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { AppNotification } from "@/types/domain";

export async function GET() {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices()!;
  const snap = await admin.db
    .collection(COLLECTIONS.NOTIFICATIONS)
    .where("recipientUid", "==", auth.user.uid)
    .limit(100)
    .get();

  const notifications = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as AppNotification)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return NextResponse.json(
    { notifications, unreadCount },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { notificationId?: unknown; markAll?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const nowIso = new Date().toISOString();

  if (body.markAll === true) {
    const unreadSnap = await admin.db
      .collection(COLLECTIONS.NOTIFICATIONS)
      .where("recipientUid", "==", auth.user.uid)
      .get();

    const batch = admin.db.batch();
    let updated = 0;
    unreadSnap.docs.forEach((doc) => {
      if (!doc.data().isRead) {
        batch.update(doc.ref, { isRead: true, readAt: nowIso });
        updated += 1;
      }
    });
    if (updated > 0) await batch.commit();
    return NextResponse.json({ ok: true, updated });
  }

  const notificationId =
    typeof body.notificationId === "string" ? body.notificationId.trim() : "";
  if (!notificationId) {
    return NextResponse.json(
      { error: "معرف الإشعار مطلوب." },
      { status: 400 }
    );
  }

  const ref = admin.db.collection(COLLECTIONS.NOTIFICATIONS).doc(notificationId);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "الإشعار غير موجود." }, { status: 404 });
  }
  const data = snap.data() as AppNotification;
  if (data.recipientUid !== auth.user.uid) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  }

  if (!data.isRead) {
    await ref.update({ isRead: true, readAt: nowIso });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const notificationId = (searchParams.get("id") ?? "").trim();
  if (!notificationId) {
    return NextResponse.json(
      { error: "معرف الإشعار مطلوب." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const ref = admin.db.collection(COLLECTIONS.NOTIFICATIONS).doc(notificationId);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "الإشعار غير موجود." }, { status: 404 });
  }

  const data = snap.data() as AppNotification;
  if (data.recipientUid !== auth.user.uid) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  }

  await ref.delete();
  return NextResponse.json({ ok: true });
}
