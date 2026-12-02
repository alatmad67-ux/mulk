import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import type { PaymentRecord } from "@/types/domain";

export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: {
    payerUid?: unknown;
    targetType?: unknown;
    targetId?: unknown;
    amountIqd?: unknown;
    method?: unknown;
    referenceNumber?: unknown;
    status?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const payerUid =
    typeof body.payerUid === "string" && body.payerUid.trim()
      ? body.payerUid.trim()
      : auth.user.uid;
  const targetId =
    typeof body.targetId === "string" ? body.targetId.trim() : "";
  const amountIqd = Number(body.amountIqd);
  if (!targetId || !Number.isFinite(amountIqd) || amountIqd < 0) {
    return NextResponse.json(
      { error: "يرجى تحديد المعرّف والمبلغ بشكل صحيح." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const nowIso = new Date().toISOString();
  const ref = admin.db.collection(COLLECTIONS.PAYMENTS).doc();
  const status = body.status === "paid" ? "paid" : "pending_verification";

  const record: Omit<PaymentRecord, "id"> = {
    payerUid,
    payerRole: "owner",
    targetType:
      body.targetType === "photography"
        ? "photography"
        : body.targetType === "commission"
          ? "commission"
          : "listing_package",
    targetId,
    packageCode: null,
    amountIqd: Math.round(amountIqd),
    currency: "IQD",
    method:
      body.method === "manual_transfer" ? "manual_transfer" : "manual_cash",
    gatewayProvider: null,
    referenceNumber:
      typeof body.referenceNumber === "string"
        ? body.referenceNumber.trim().slice(0, 80)
        : "",
    receiptImageUrl: null,
    status,
    verifiedByAdminUid: status === "paid" ? auth.user.uid : null,
    verifiedAt: status === "paid" ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await ref.set(record);
  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: "admin_create_payment",
    targetCollection: COLLECTIONS.PAYMENTS,
    targetId: ref.id,
    summary: `تسجيل دفعة يدوية بقيمة ${record.amountIqd} د.ع.`,
  });

  return NextResponse.json({ ok: true, payment: { id: ref.id, ...record } }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { paymentId?: unknown; status?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const paymentId =
    typeof body.paymentId === "string" ? body.paymentId.trim() : "";
  const nextStatus = body.status as "paid" | "rejected" | "refunded";
  if (!paymentId || !["paid", "rejected", "refunded"].includes(nextStatus)) {
    return NextResponse.json({ error: "بيانات الدفعة غير صالحة." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const ref = admin.db.collection(COLLECTIONS.PAYMENTS).doc(paymentId);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "سجل الدفع غير موجود." }, { status: 404 });
  }

  const payment = snap.data() as PaymentRecord;
  const nowIso = new Date().toISOString();

  await ref.update({
    status: nextStatus,
    verifiedByAdminUid: auth.user.uid,
    verifiedAt: nowIso,
    updatedAt: nowIso,
  });

  if (payment.targetType === "listing_package" && payment.targetId) {
    await admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .doc(payment.targetId)
      .update({ paymentStatus: nextStatus, updatedAt: nowIso })
      .catch(() => {});
  } else if (payment.targetType === "photography" && payment.targetId) {
    await admin.db
      .collection(COLLECTIONS.PHOTOGRAPHY_BOOKINGS)
      .doc(payment.targetId)
      .update({ paymentStatus: nextStatus, updatedAt: nowIso })
      .catch(() => {});
  }

  await dispatchNotification({
    recipientUid: payment.payerUid,
    eventType: "payment_commission_update",
    title: "تحديث حالة الدفع",
    body: `تم تحديث حالة الدفعة (${payment.amountIqd.toLocaleString("ar-IQ")} د.ع) إلى: ${nextStatus}.`,
    link: "/dashboard",
    dedupeKey: `pay_${paymentId}_${nextStatus}`,
  });

  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: `payment_${nextStatus}`,
    targetCollection: COLLECTIONS.PAYMENTS,
    targetId: paymentId,
    summary: `تحديث حالة الدفع اليدوي إلى ${nextStatus}.`,
  });

  return NextResponse.json({ ok: true, paymentId, status: nextStatus });
}
