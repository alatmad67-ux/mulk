import { NextResponse } from "next/server";
import { requireServerUser, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { ContractStatus, OfficeContract } from "@/types/domain";

const VALID_STATUSES: ContractStatus[] = [
  "draft",
  "ready_to_print",
  "printed",
  "archived",
];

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
  const snap = await admin.db.collection(COLLECTIONS.CONTRACTS).doc(id).get();
  if (!snap.exists) {
    return NextResponse.json({ error: "العقد غير موجود." }, { status: 404 });
  }

  const contract = { id: snap.id, ...snap.data() } as OfficeContract;
  const { profile } = auth.user;
  const isOwnerOffice =
    profile.role === "office" &&
    profile.accountStatus === "active" &&
    profile.officeId === contract.officeId;

  if (!isOwnerOffice && profile.role !== "super_admin") {
    return NextResponse.json(
      { error: "غير مصرح بالوصول إلى عقود مكتب آخر." },
      { status: 403 }
    );
  }

  return NextResponse.json({ contract });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { profile } = auth.user;
  if (
    profile.role !== "office" ||
    !profile.officeId ||
    profile.accountStatus !== "active"
  ) {
    return NextResponse.json(
      { error: "تعديل العقود متاح لحسابات المكاتب المعتمدة فقط." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const admin = getAdminServices()!;
  const ref = admin.db.collection(COLLECTIONS.CONTRACTS).doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "العقد غير موجود." }, { status: 404 });
  }

  const existing = { id: snap.id, ...snap.data() } as OfficeContract;
  if (existing.officeId !== profile.officeId) {
    return NextResponse.json(
      { error: "غير مصرح لك بتعديل عقد يخص مكتباً آخر." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = { updatedAt: nowIso };

  if (typeof body.status === "string" && VALID_STATUSES.includes(body.status as ContractStatus)) {
    updates.status = body.status;
    updates.archivedAt = body.status === "archived" ? nowIso : null;
  }

  if (body.dealType === "sale" || body.dealType === "rent") {
    updates.dealType = body.dealType;
  }
  if (typeof body.propertyTitle === "string" && body.propertyTitle.trim().length >= 3) {
    updates.propertyTitle = body.propertyTitle.trim().slice(0, 160);
  }
  if (typeof body.propertyDistrict === "string") {
    updates.propertyDistrict = body.propertyDistrict.trim().slice(0, 80);
  }
  if (typeof body.propertyAddress === "string") {
    updates.propertyAddress = body.propertyAddress.trim().slice(0, 200);
  }
  if (typeof body.deedType === "string") {
    updates.deedType = body.deedType.trim().slice(0, 80);
  }
  if (body.amountIqd !== undefined && Number.isFinite(Number(body.amountIqd))) {
    updates.amountIqd = Math.max(0, Math.round(Number(body.amountIqd)));
  }
  if (typeof body.rentDuration === "string") {
    updates.rentDuration = body.rentDuration.trim().slice(0, 80);
  }
  if (typeof body.startDate === "string") {
    updates.startDate = body.startDate.trim().slice(0, 30);
  }
  if (typeof body.endDate === "string") {
    updates.endDate = body.endDate.trim().slice(0, 30);
  }
  if (typeof body.additionalTerms === "string") {
    updates.additionalTerms = body.additionalTerms.trim().slice(0, 2000);
  }
  if (typeof body.notes === "string") {
    updates.notes = body.notes.trim().slice(0, 1000);
  }

  if (typeof body.firstParty === "object" && body.firstParty !== null) {
    const fp = body.firstParty as Record<string, unknown>;
    updates.firstParty = {
      name: String(fp.name ?? existing.firstParty.name).trim().slice(0, 100),
      phone: String(fp.phone ?? existing.firstParty.phone).trim().slice(0, 30),
      identifierNotes: String(
        fp.identifierNotes ?? existing.firstParty.identifierNotes
      )
        .trim()
        .slice(0, 160),
    };
  }
  if (typeof body.secondParty === "object" && body.secondParty !== null) {
    const sp = body.secondParty as Record<string, unknown>;
    updates.secondParty = {
      name: String(sp.name ?? existing.secondParty.name).trim().slice(0, 100),
      phone: String(sp.phone ?? existing.secondParty.phone).trim().slice(0, 30),
      identifierNotes: String(
        sp.identifierNotes ?? existing.secondParty.identifierNotes
      )
        .trim()
        .slice(0, 160),
    };
  }

  await ref.update(updates);

  await writeAuditLog({
    actorUid: profile.uid,
    actorRole: "office",
    action:
      updates.status === "archived"
        ? "office_contract_archived"
        : "office_contract_updated",
    targetCollection: COLLECTIONS.CONTRACTS,
    targetId: id,
    summary:
      updates.status === "archived"
        ? `أرشفة العقد رقم ${existing.contractNumber}`
        : `تحديث بيانات العقد رقم ${existing.contractNumber}`,
    metadata: {
      officeId: profile.officeId,
      contractNumber: existing.contractNumber,
      status: String(updates.status ?? existing.status),
    },
  });

  const refreshed = await ref.get();
  return NextResponse.json({
    ok: true,
    contract: { id: refreshed.id, ...refreshed.data() } as OfficeContract,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { profile } = auth.user;
  if (
    profile.role !== "office" ||
    !profile.officeId ||
    profile.accountStatus !== "active"
  ) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  }

  const { id } = await context.params;
  const admin = getAdminServices()!;
  const ref = admin.db.collection(COLLECTIONS.CONTRACTS).doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "العقد غير موجود." }, { status: 404 });
  }

  const existing = snap.data() as OfficeContract;
  if (existing.officeId !== profile.officeId) {
    return NextResponse.json({ error: "غير مصرح بحذف هذا العقد." }, { status: 403 });
  }
  if (existing.status !== "draft") {
    return NextResponse.json(
      { error: "يمكن حذف المسودات فقط، بينما العقود المعتمدة أو المطبوعة تُؤرشف." },
      { status: 400 }
    );
  }

  await ref.delete();

  await writeAuditLog({
    actorUid: profile.uid,
    actorRole: "office",
    action: "office_contract_deleted",
    targetCollection: COLLECTIONS.CONTRACTS,
    targetId: id,
    summary: `حذف مسودة العقد رقم ${existing.contractNumber}`,
    metadata: {
      officeId: profile.officeId,
      contractNumber: existing.contractNumber,
    },
  });

  return NextResponse.json({ ok: true });
}
