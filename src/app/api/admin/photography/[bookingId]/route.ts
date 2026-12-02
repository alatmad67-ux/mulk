import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { bookingId } = await context.params;
  let body: { status?: unknown; paymentStatus?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const ref = admin.db.collection(COLLECTIONS.PHOTOGRAPHY_BOOKINGS).doc(bookingId);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "طلب التصوير غير موجود." }, { status: 404 });
  }

  const update: Record<string, string> = {
    updatedAt: new Date().toISOString(),
  };
  if (
    typeof body.status === "string" &&
    ["requested", "scheduled", "completed", "cancelled"].includes(body.status)
  ) {
    update.status = body.status;
  }
  if (
    typeof body.paymentStatus === "string" &&
    ["unpaid", "pending_verification", "paid", "rejected"].includes(body.paymentStatus)
  ) {
    update.paymentStatus = body.paymentStatus;
  }

  await ref.update(update);
  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: "admin_update_photography",
    targetCollection: COLLECTIONS.PHOTOGRAPHY_BOOKINGS,
    targetId: bookingId,
    summary: `تحديث موعد التصوير الاحترافي (${bookingId}).`,
  });

  return NextResponse.json({ ok: true });
}
