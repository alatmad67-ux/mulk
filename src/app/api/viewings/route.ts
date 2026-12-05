import { NextResponse } from "next/server";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/security/rate-limit";
import type { PropertyListing, ViewingAppointment } from "@/types/domain";

export async function GET() {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices()!;
  const { profile } = auth.user;

  let snap: FirebaseFirestore.QuerySnapshot;
  if (profile.role === "super_admin") {
    snap = await admin.db
      .collection(COLLECTIONS.VIEWINGS)
      .orderBy("createdAt", "desc")
      .limit(80)
      .get();
  } else if (profile.role === "office") {
    snap = await admin.db
      .collection(COLLECTIONS.VIEWINGS)
      .where("handlerUid", "==", profile.uid)
      .orderBy("createdAt", "desc")
      .limit(60)
      .get();
  } else {
    snap = await admin.db
      .collection(COLLECTIONS.VIEWINGS)
      .where("customerUid", "==", profile.uid)
      .orderBy("createdAt", "desc")
      .limit(60)
      .get();
  }

  const viewings = snap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as ViewingAppointment
  );
  return NextResponse.json({ viewings });
}

export async function POST(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit({
    key: `viewings:create:${auth.user.uid}`,
    limit: 15,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  let body: {
    propertyId?: unknown;
    preferredDate?: unknown;
    preferredSlot?: unknown;
    notes?: unknown;
    phone?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const propertyId =
    typeof body.propertyId === "string" ? body.propertyId.trim() : "";
  const preferredDate =
    typeof body.preferredDate === "string" ? body.preferredDate.trim() : "";
  const preferredSlot =
    typeof body.preferredSlot === "string"
      ? body.preferredSlot.trim().slice(0, 60)
      : "صباحاً (10:00 - 12:00)";
  const notes =
    typeof body.notes === "string" ? body.notes.trim().slice(0, 600) : "";

  if (!propertyId || !preferredDate) {
    return NextResponse.json(
      { error: "يرجى تحديد العقار والتاريخ المفضل للمعاينة." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const propSnap = await admin.db
    .collection(COLLECTIONS.PROPERTIES)
    .doc(propertyId)
    .get();
  if (!propSnap.exists) {
    return NextResponse.json({ error: "العقار غير موجود." }, { status: 404 });
  }

  const prop = propSnap.data() as PropertyListing;
  let handlerType: "admin" | "office" = "admin";
  let handlerUid = "";

  if (!prop.managedByAdmin && prop.ownerRole === "office" && prop.officeId) {
    handlerType = "office";
    handlerUid = prop.ownerUid;
  } else {
    const adminSnap = await admin.db
      .collection(COLLECTIONS.USERS)
      .where("role", "==", "super_admin")
      .limit(1)
      .get();
    handlerUid = adminSnap.empty ? prop.ownerUid : adminSnap.docs[0].id;
  }

  const nowIso = new Date().toISOString();
  const ref = admin.db.collection(COLLECTIONS.VIEWINGS).doc();
  const record: Omit<ViewingAppointment, "id"> = {
    propertyId,
    propertyTitle: prop.title,
    customerUid: auth.user.uid,
    customerName: auth.user.profile.displayName,
    customerPhone:
      (typeof body.phone === "string" && body.phone.trim()) ||
      auth.user.profile.phone ||
      "",
    handlerType,
    handlerUid,
    officeId: prop.officeId,
    preferredDate,
    preferredSlot,
    confirmedDateTime: null,
    notes,
    status: "requested",
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await ref.set(record);

  if (handlerUid && handlerUid !== auth.user.uid) {
    await dispatchNotification({
      recipientUid: handlerUid,
      eventType: "viewing_requested",
      title: "طلب معاينة عقار جديد",
      body: `طلب ${auth.user.profile.displayName} معاينة «${prop.title}» بتاريخ ${preferredDate}.`,
      link: handlerType === "office" ? "/dashboard/office" : "/dashboard/admin",
      dedupeKey: `viewing_req_${ref.id}`,
    });
  }

  return NextResponse.json(
    { ok: true, viewing: { id: ref.id, ...record } },
    { status: 201 }
  );
}
