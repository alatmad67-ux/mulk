import { NextResponse } from "next/server";
import { requireServerUser, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/security/rate-limit";
import { generateContractNumber, getEffectivePropertyCode } from "@/lib/utils";
import type {
  ContractDealType,
  ContractStatus,
  OfficeContract,
  PropertyListing,
  RealEstateOffice,
} from "@/types/domain";

interface CreateContractBody {
  dealType?: unknown;
  status?: unknown;
  propertySource?: unknown;
  propertyId?: unknown;
  propertyTitle?: unknown;
  propertyTypeLabel?: unknown;
  propertyDistrict?: unknown;
  propertyAddress?: unknown;
  propertyAreaSqm?: unknown;
  deedType?: unknown;
  firstParty?: {
    name?: unknown;
    phone?: unknown;
    identifierNotes?: unknown;
  };
  secondParty?: {
    name?: unknown;
    phone?: unknown;
    identifierNotes?: unknown;
  };
  amountIqd?: unknown;
  rentDuration?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  additionalTerms?: unknown;
  notes?: unknown;
}

export async function GET(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { profile } = auth.user;
  if (profile.role !== "office" || !profile.officeId) {
    return NextResponse.json(
      { error: "قسم العقود متاح لحسابات المكاتب العقارية المعتمدة فقط." },
      { status: 403 }
    );
  }

  if (profile.accountStatus !== "active") {
    return NextResponse.json(
      { error: "يجب اعتماد حساب المكتب العقاري قبل استخدام إدارة العقود." },
      { status: 403 }
    );
  }

  const admin = getAdminServices()!;
  const snap = await admin.db
    .collection(COLLECTIONS.CONTRACTS)
    .where("officeId", "==", profile.officeId)
    .limit(150)
    .get();

  let contracts = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as OfficeContract)
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));

  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status")?.trim();
  const q = searchParams.get("q")?.trim().toLowerCase();

  if (statusFilter && statusFilter !== "all") {
    contracts = contracts.filter((c) => c.status === statusFilter);
  }
  if (q) {
    contracts = contracts.filter((c) => {
      return (
        c.contractNumber.toLowerCase().includes(q) ||
        c.firstParty.name.toLowerCase().includes(q) ||
        c.secondParty.name.toLowerCase().includes(q) ||
        (c.propertyCode ?? "").toLowerCase().includes(q) ||
        c.propertyTitle.toLowerCase().includes(q) ||
        c.propertyDistrict.toLowerCase().includes(q) ||
        c.dealType.toLowerCase().includes(q) ||
        c.startDate.toLowerCase().includes(q)
      );
    });
  }

  return NextResponse.json({ contracts });
}

export async function POST(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { profile } = auth.user;
  if (profile.role !== "office" || !profile.officeId) {
    return NextResponse.json(
      { error: "إنشاء العقود متاح لحسابات المكاتب العقارية المعتمدة فقط." },
      { status: 403 }
    );
  }
  if (profile.accountStatus !== "active") {
    return NextResponse.json(
      { error: "يجب اعتماد حساب المكتب العقاري قبل إنشاء العقود." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit({
    key: `contracts:create:${profile.uid}`,
    limit: 25,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  let body: CreateContractBody;
  try {
    body = (await request.json()) as CreateContractBody;
  } catch {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة." }, { status: 400 });
  }

  const dealType: ContractDealType =
    body.dealType === "rent" ? "rent" : "sale";
  const initialStatus: ContractStatus =
    body.status === "ready_to_print" ? "ready_to_print" : "draft";

  const firstPartyName = String(body.firstParty?.name ?? "").trim().slice(0, 100);
  const secondPartyName = String(body.secondParty?.name ?? "").trim().slice(0, 100);
  if (firstPartyName.length < 2 || secondPartyName.length < 2) {
    return NextResponse.json(
      { error: "يرجى إدخال اسم الطرف الأول واسم الطرف الثاني." },
      { status: 400 }
    );
  }

  const amountIqd = Number(body.amountIqd);
  if (!Number.isFinite(amountIqd) || amountIqd < 0) {
    return NextResponse.json(
      { error: "يرجى إدخال قيمة المبلغ أو بدل الإيجار بشكل صحيح." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const officeSnap = await admin.db
    .collection(COLLECTIONS.OFFICES)
    .doc(profile.officeId)
    .get();
  if (!officeSnap.exists) {
    return NextResponse.json({ error: "ملف المكتب غير موجود." }, { status: 404 });
  }
  const office = officeSnap.data() as RealEstateOffice;
  if (office.status !== "active") {
    return NextResponse.json(
      { error: "المكتب غير مفعل حالياً لإنشاء العقود." },
      { status: 403 }
    );
  }

  let propertySource: "platform" | "external" =
    body.propertySource === "platform" ? "platform" : "external";
  let propertyId: string | null = null;
  let propertyCode: string | null = null;
  let propertyTitle = String(body.propertyTitle ?? "").trim().slice(0, 160);
  const propertyTypeLabel = String(body.propertyTypeLabel ?? "").trim().slice(0, 60);
  let propertyDistrict = String(body.propertyDistrict ?? "").trim().slice(0, 80);
  let propertyAddress = String(body.propertyAddress ?? "").trim().slice(0, 200);
  let propertyAreaSqm =
    body.propertyAreaSqm !== undefined &&
    body.propertyAreaSqm !== "" &&
    Number.isFinite(Number(body.propertyAreaSqm))
      ? Math.max(0, Math.round(Number(body.propertyAreaSqm)))
      : null;
  let deedType = String(body.deedType ?? "").trim().slice(0, 80);

  if (propertySource === "platform" && typeof body.propertyId === "string" && body.propertyId.trim()) {
    const propSnap = await admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .doc(body.propertyId.trim())
      .get();
    if (!propSnap.exists) {
      return NextResponse.json(
        { error: "العقار المختار غير موجود في المنصة." },
        { status: 404 }
      );
    }
    const prop = { id: propSnap.id, ...propSnap.data() } as PropertyListing;
    // Allow linking office's own properties or public approved listings
    if (prop.officeId !== office.id && prop.moderationStatus !== "approved") {
      return NextResponse.json(
        { error: "لا تملك صلاحية ربط هذا العقار." },
        { status: 403 }
      );
    }
    propertyId = prop.id;
    propertyCode = getEffectivePropertyCode(prop);
    propertyTitle = propertyTitle || prop.title;
    propertyDistrict = propertyDistrict || prop.district;
    propertyAddress = propertyAddress || prop.addressDetails;
    propertyAreaSqm = propertyAreaSqm ?? prop.areaSqm;
    deedType = deedType || prop.deedType;
  } else {
    propertySource = "external";
  }

  if (propertyTitle.length < 3) {
    return NextResponse.json(
      { error: "يرجى إدخال وصف أو عنوان العقار في العقد." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const contractRef = admin.db.collection(COLLECTIONS.CONTRACTS).doc();
  const newContract: Omit<OfficeContract, "id"> = {
    contractNumber: generateContractNumber(),
    officeId: office.id,
    officeName: office.name,
    createdByUid: profile.uid,
    dealType,
    status: initialStatus,
    propertySource,
    propertyId,
    propertyCode,
    propertyTitle,
    propertyTypeLabel,
    propertyDistrict,
    propertyAddress,
    propertyAreaSqm,
    deedType,
    firstParty: {
      name: firstPartyName,
      phone: String(body.firstParty?.phone ?? "").trim().slice(0, 30),
      identifierNotes: String(body.firstParty?.identifierNotes ?? "")
        .trim()
        .slice(0, 160),
    },
    secondParty: {
      name: secondPartyName,
      phone: String(body.secondParty?.phone ?? "").trim().slice(0, 30),
      identifierNotes: String(body.secondParty?.identifierNotes ?? "")
        .trim()
        .slice(0, 160),
    },
    amountIqd: Math.round(amountIqd),
    rentDuration:
      dealType === "rent"
        ? String(body.rentDuration ?? "").trim().slice(0, 80)
        : "",
    startDate: String(body.startDate ?? "").trim().slice(0, 30),
    endDate: String(body.endDate ?? "").trim().slice(0, 30),
    additionalTerms: String(body.additionalTerms ?? "").trim().slice(0, 2000),
    notes: String(body.notes ?? "").trim().slice(0, 1000),
    scannedCopyUrl: null,
    pdfTemplateStatus: "pending_legal_template",
    createdAt: nowIso,
    updatedAt: nowIso,
    archivedAt: null,
  };

  await contractRef.set(newContract);

  await writeAuditLog({
    actorUid: profile.uid,
    actorRole: "office",
    action: "office_contract_created",
    targetCollection: COLLECTIONS.CONTRACTS,
    targetId: contractRef.id,
    summary: `إنشاء عقد (${dealType === "sale" ? "بيع" : "إيجار"}) رقم ${newContract.contractNumber}`,
    metadata: {
      officeId: office.id,
      contractNumber: newContract.contractNumber,
      dealType,
      status: initialStatus,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      contract: { id: contractRef.id, ...newContract },
    },
    { status: 201 }
  );
}
