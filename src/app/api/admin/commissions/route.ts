import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import type { CommissionRecord, RealEstateOffice } from "@/types/domain";

export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: {
    officeId?: unknown;
    agreementType?: unknown;
    ratePercent?: unknown;
    fixedAmountIqd?: unknown;
    commissionAmountIqd?: unknown;
    notes?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const officeId = typeof body.officeId === "string" ? body.officeId.trim() : "";
  if (!officeId) {
    return NextResponse.json({ error: "معرف المكتب مطلوب." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const officeRef = admin.db.collection(COLLECTIONS.OFFICES).doc(officeId);
  const officeSnap = await officeRef.get();
  if (!officeSnap.exists) {
    return NextResponse.json({ error: "المكتب غير موجود." }, { status: 404 });
  }

  const office = officeSnap.data() as RealEstateOffice;
  const nowIso = new Date().toISOString();
  const agreementType = body.agreementType === "fixed" ? "fixed" : "percentage";
  const ratePercent =
    agreementType === "percentage" ? Number(body.ratePercent) || 2 : null;
  const fixedAmountIqd =
    agreementType === "fixed" ? Number(body.fixedAmountIqd) || 0 : null;
  const notes =
    typeof body.notes === "string" ? body.notes.trim().slice(0, 400) : "";

  await officeRef.update({
    commissionAgreement: {
      type: agreementType,
      ratePercent,
      fixedAmountIqd,
      notes,
      updatedAt: nowIso,
    },
    updatedAt: nowIso,
  });

  const commRef = admin.db.collection(COLLECTIONS.COMMISSIONS).doc();
  const record: Omit<CommissionRecord, "id"> = {
    officeId,
    officeOwnerUid: office.ownerUid,
    officeName: office.name,
    propertyId: null,
    dealType: "sale",
    agreementType,
    ratePercent,
    fixedAmountIqd,
    dealValueIqd: null,
    commissionAmountIqd: Number(body.commissionAmountIqd) || 0,
    status: "agreement_active",
    notes,
    createdByAdminUid: auth.user.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await commRef.set(record);

  await dispatchNotification({
    recipientUid: office.ownerUid,
    eventType: "payment_commission_update",
    title: "تحديث اتفاقية العمولة",
    body: `تم تحديث اتفاقية العمولة لمكتب ${office.name} من قبل إدارة مُلك.`,
    link: "/dashboard/office",
    dedupeKey: `comm_${commRef.id}`,
  });

  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: "admin_update_commission",
    targetCollection: COLLECTIONS.OFFICES,
    targetId: officeId,
    summary: `تحديث اتفاقية العمولة لمكتب ${office.name}.`,
  });

  return NextResponse.json({ ok: true, commission: { id: commRef.id, ...record } }, { status: 201 });
}
