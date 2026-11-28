import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import type { AccountStatus, OfficeStatus, RealEstateOffice } from "@/types/domain";

interface StatusBody {
  status?: unknown;
  notes?: unknown;
}

const ALLOWED_OFFICE_STATUSES: OfficeStatus[] = [
  "active",
  "suspended",
  "rejected",
  "pending_approval",
];

function mapOfficeToAccountStatus(officeStatus: OfficeStatus): AccountStatus {
  if (officeStatus === "active") return "active";
  if (officeStatus === "suspended" || officeStatus === "rejected") {
    return "suspended";
  }
  return "pending_approval";
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ officeId: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { officeId } = await context.params;
  let body: StatusBody;
  try {
    body = (await request.json()) as StatusBody;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const nextStatus = body.status as OfficeStatus;
  if (!ALLOWED_OFFICE_STATUSES.includes(nextStatus)) {
    return NextResponse.json(
      { error: "حالة المكتب المطلوبة غير صالحة." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const officeRef = admin.db.collection(COLLECTIONS.OFFICES).doc(officeId);
  const officeSnap = await officeRef.get();

  if (!officeSnap.exists) {
    return NextResponse.json(
      { error: "المكتب العقاري غير موجود." },
      { status: 404 }
    );
  }

  const office = officeSnap.data() as RealEstateOffice;
  const nowIso = new Date().toISOString();
  const nextAccountStatus = mapOfficeToAccountStatus(nextStatus);

  await admin.db.runTransaction(async (tx) => {
    tx.update(officeRef, {
      status: nextStatus,
      verifiedByAdmin: nextStatus === "active",
      updatedAt: nowIso,
    });
    tx.update(admin.db.collection(COLLECTIONS.USERS).doc(office.ownerUid), {
      accountStatus: nextAccountStatus,
      updatedAt: nowIso,
    });
  });

  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: `office_status_${nextStatus}`,
    targetCollection: COLLECTIONS.OFFICES,
    targetId: officeId,
    summary: `تغيير حالة مكتب «${office.name}» إلى ${nextStatus}.`,
    metadata: {
      officeName: office.name,
      nextStatus,
      notes: typeof body.notes === "string" ? body.notes.slice(0, 300) : null,
    },
  });

  await dispatchNotification({
    recipientUid: office.ownerUid,
    eventType:
      nextStatus === "active" ? "listing_approved" : "listing_rejected",
    title:
      nextStatus === "active"
        ? "تم تفعيل حساب مكتبك العقاري في مُلك"
        : "تحديث حالة اعتماد مكتبك العقاري",
    body:
      nextStatus === "active"
        ? `أصبح مكتب «${office.name}» معتمداً ويمكنك الآن نشر العقارات وإدارة المعاينات.`
        : `تم تحديث حالة مكتب «${office.name}» إلى: ${nextStatus}.`,
    link: "/dashboard/office",
    dedupeKey: `office_status:${officeId}:${nextStatus}:${nowIso.slice(0, 13)}`,
  });

  return NextResponse.json({
    ok: true,
    officeId,
    status: nextStatus,
  });
}
