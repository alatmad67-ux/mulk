import { NextResponse } from "next/server";
import { getServerSessionUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import { buildRateLimitResponse, checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { getEffectivePropertyCode } from "@/lib/utils";
import type { PropertyListing, PropertyReport } from "@/types/domain";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit({
    key: `properties:report:${ip}`,
    limit: 6,
    windowMs: 10 * 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  const { id } = await context.params;
  if (!id || id.length > 128) {
    return NextResponse.json({ error: "معرّف العقار غير صالح." }, { status: 400 });
  }

  let body: { reason?: unknown; details?: unknown };
  try {
    body = (await request.json()) as { reason?: unknown; details?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 120) : "";
  const details = typeof body.details === "string" ? body.details.trim().slice(0, 500) : "";
  if (reason.length < 3) {
    return NextResponse.json(
      { error: "يرجى تحديد سبب البلاغ." },
      { status: 400 }
    );
  }

  const admin = getAdminServices();
  if (!admin) {
    return NextResponse.json(
      { error: "الخدمة غير متاحة مؤقتاً، يرجى المحاولة لاحقاً." },
      { status: 503 }
    );
  }

  const propSnap = await admin.db.collection(COLLECTIONS.PROPERTIES).doc(id).get();
  if (!propSnap.exists) {
    return NextResponse.json({ error: "العقار غير موجود." }, { status: 404 });
  }

  const property = { id: propSnap.id, ...propSnap.data() } as PropertyListing;
  if (property.moderationStatus !== "approved") {
    return NextResponse.json({ error: "العقار غير متاح." }, { status: 404 });
  }

  const sessionUser = await getServerSessionUser();
  const reportRef = admin.db.collection(COLLECTIONS.PROPERTY_REPORTS).doc();
  const report: Omit<PropertyReport, "id"> = {
    propertyId: property.id,
    propertyCode: getEffectivePropertyCode(property),
    propertyTitle: property.title,
    reporterUid: sessionUser?.uid ?? null,
    reason,
    details,
    status: "open",
    createdAt: new Date().toISOString(),
  };

  await reportRef.set(report);

  try {
    const superAdminSnap = await admin.db
      .collection(COLLECTIONS.USERS)
      .where("role", "==", "super_admin")
      .limit(1)
      .get();
    const adminUid = superAdminSnap.docs[0]?.id;
    if (adminUid) {
      await dispatchNotification({
        recipientUid: adminUid,
        eventType: "property_status_changed",
        title: `بلاغ جديد على عقار: ${property.title}`,
        body: `السبب: ${reason}${details ? ` — ${details}` : ""}`,
        link: `/p/${getEffectivePropertyCode(property)}`,
        dedupeKey: `report:${property.id}:${reportRef.id}`,
      });
    }
  } catch {
    // Non-fatal notification
  }

  return NextResponse.json({ ok: true, id: reportRef.id }, { status: 201 });
}
