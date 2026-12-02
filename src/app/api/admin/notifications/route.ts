import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";

export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: {
    targetRole?: unknown; // "all" | "customer" | "owner" | "office"
    recipientUid?: unknown;
    title?: unknown;
    body?: unknown;
    link?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
  const message = typeof body.body === "string" ? body.body.trim().slice(0, 400) : "";
  const link = typeof body.link === "string" && body.link.startsWith("/") ? body.link : "/notifications";

  if (!title || !message) {
    return NextResponse.json(
      { error: "عنوان الإشعار ونصه مطلوبان." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  let recipientUids: string[] = [];

  if (typeof body.recipientUid === "string" && body.recipientUid.trim()) {
    recipientUids = [body.recipientUid.trim()];
  } else {
    const role = typeof body.targetRole === "string" ? body.targetRole : "all";
    const usersSnap =
      role === "customer" || role === "owner" || role === "office"
        ? await admin.db
            .collection(COLLECTIONS.USERS)
            .where("role", "==", role)
            .limit(150)
            .get()
        : await admin.db.collection(COLLECTIONS.USERS).limit(150).get();
    recipientUids = usersSnap.docs.map((d) => d.id);
  }

  const stamp = Date.now();
  await Promise.all(
    recipientUids.map((uid) =>
      dispatchNotification({
        recipientUid: uid,
        eventType: "property_status_changed",
        title,
        body: message,
        link,
        dedupeKey: `admin_broadcast_${stamp}_${uid}`,
      })
    )
  );

  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: "admin_send_notification",
    targetCollection: COLLECTIONS.NOTIFICATIONS,
    targetId: String(stamp),
    summary: `إرسال إشعار إداري إلى ${recipientUids.length} مستخدم: ${title}`,
  });

  return NextResponse.json({ ok: true, sentCount: recipientUids.length });
}
