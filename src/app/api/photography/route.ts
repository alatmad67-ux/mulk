import { NextResponse } from "next/server";
import { requireServerUser } from "@/lib/auth/server";
import { fetchPlatformSettings } from "@/lib/data/public-queries";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { PhotographyBooking } from "@/types/domain";

export async function GET() {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices()!;
  const snap =
    auth.user.profile.role === "super_admin"
      ? await admin.db
          .collection(COLLECTIONS.PHOTOGRAPHY_BOOKINGS)
          .orderBy("createdAt", "desc")
          .limit(60)
          .get()
      : await admin.db
          .collection(COLLECTIONS.PHOTOGRAPHY_BOOKINGS)
          .where("requesterUid", "==", auth.user.uid)
          .orderBy("createdAt", "desc")
          .limit(40)
          .get();

  const bookings = snap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as PhotographyBooking
  );
  return NextResponse.json({ bookings });
}

export async function POST(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { profile } = auth.user;
  if (!["owner", "office", "super_admin"].includes(profile.role)) {
    return NextResponse.json(
      { error: "حجز التصوير متاح لأصحاب العقارات والمكاتب والإدارة فقط." },
      { status: 403 }
    );
  }

  let body: {
    propertyId?: unknown;
    district?: unknown;
    addressDetails?: unknown;
    preferredDate?: unknown;
    notes?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const district =
    typeof body.district === "string" ? body.district.trim().slice(0, 80) : "";
  const preferredDate =
    typeof body.preferredDate === "string" ? body.preferredDate.trim() : "";
  if (!district || !preferredDate) {
    return NextResponse.json(
      { error: "يرجى تحديد المنطقة والتاريخ المفضل للتصوير." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const settings = (await fetchPlatformSettings()).data;
  const photoPkg = settings.packages.find(
    (p) => p.code === "listing_with_photo"
  );
  const nowIso = new Date().toISOString();
  const ref = admin.db.collection(COLLECTIONS.PHOTOGRAPHY_BOOKINGS).doc();

  const record: Omit<PhotographyBooking, "id"> = {
    propertyId:
      typeof body.propertyId === "string" && body.propertyId.trim()
        ? body.propertyId.trim()
        : null,
    requesterUid: profile.uid,
    requesterRole: profile.role as "owner" | "office" | "super_admin",
    district,
    addressDetails:
      typeof body.addressDetails === "string"
        ? body.addressDetails.trim().slice(0, 200)
        : "",
    preferredDate,
    packageFeeIqd: photoPkg?.priceIqd ?? 25000,
    paymentStatus: "unpaid",
    status: "requested",
    notes:
      typeof body.notes === "string" ? body.notes.trim().slice(0, 600) : "",
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await ref.set(record);
  return NextResponse.json(
    { ok: true, booking: { id: ref.id, ...record } },
    { status: 201 }
  );
}
