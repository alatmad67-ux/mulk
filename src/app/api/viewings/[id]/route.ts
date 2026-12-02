import { NextResponse } from "next/server";
import { requireServerUser, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import type { ViewingAppointment } from "@/types/domain";

const VALID_STATUSES = ["requested", "confirmed", "completed", "cancelled"] as const;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  let body: { status?: unknown; confirmedDateTime?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const nextStatus = body.status as (typeof VALID_STATUSES)[number];
  if (!VALID_STATUSES.includes(nextStatus)) {
    return NextResponse.json({ error: "حالة المعاينة غير صالحة." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const ref = admin.db.collection(COLLECTIONS.VIEWINGS).doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "موعد المعاينة غير موجود." }, { status: 404 });
  }

  const existing = { id: snap.id, ...snap.data() } as ViewingAppointment;
  const { profile } = auth.user;
  const isAdmin = profile.role === "super_admin";
  const isHandler = existing.handlerUid === profile.uid;
  const isCustomer = existing.customerUid === profile.uid;

  if (!isAdmin && !isHandler && !(isCustomer && nextStatus === "cancelled")) {
    return NextResponse.json(
      { error: "غير مصرح لك بتحديث موعد المعاينة." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  const confirmedDateTime =
    typeof body.confirmedDateTime === "string" && body.confirmedDateTime.trim()
      ? body.confirmedDateTime.trim()
      : existing.confirmedDateTime;

  await ref.update({
    status: nextStatus,
    confirmedDateTime,
    updatedAt: nowIso,
  });

  if (nextStatus === "confirmed") {
    await dispatchNotification({
      recipientUid: existing.customerUid,
      eventType: "viewing_confirmed",
      title: "تم تأكيد موعد المعاينة",
      body: `تم تأكيد معاينة «${existing.propertyTitle}»${confirmedDateTime ? ` في ${confirmedDateTime}` : ` بتاريخ ${existing.preferredDate}`}.`,
      link: "/dashboard/customer",
      dedupeKey: `viewing_conf_${id}_${nowIso.slice(0, 13)}`,
    });
  }

  if (isAdmin) {
    await writeAuditLog({
      actorUid: profile.uid,
      actorRole: "super_admin",
      action: `viewing_${nextStatus}`,
      targetCollection: COLLECTIONS.VIEWINGS,
      targetId: id,
      summary: `تحديث موعد معاينة «${existing.propertyTitle}» إلى ${nextStatus}.`,
    });
  }

  return NextResponse.json({
    ok: true,
    viewing: { ...existing, status: nextStatus, confirmedDateTime, updatedAt: nowIso },
  });
}
