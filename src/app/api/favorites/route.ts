import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";

export async function GET() {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices()!;
  const snap = await admin.db
    .collection(COLLECTIONS.FAVORITES)
    .where("userId", "==", auth.user.uid)
    .get();

  const propertyIds = snap.docs
    .map((d) => String(d.data().propertyId ?? ""))
    .filter(Boolean);

  return NextResponse.json({ propertyIds });
}

export async function POST(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { propertyId?: unknown };
  try {
    body = (await request.json()) as { propertyId?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const propertyId =
    typeof body.propertyId === "string" ? body.propertyId.trim() : "";
  if (!propertyId) {
    return NextResponse.json(
      { error: "معرف العقار مطلوب." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const favId = `${auth.user.uid}_${propertyId}`;
  const favRef = admin.db.collection(COLLECTIONS.FAVORITES).doc(favId);
  const propRef = admin.db.collection(COLLECTIONS.PROPERTIES).doc(propertyId);

  const favSnap = await favRef.get();
  if (favSnap.exists) {
    await favRef.delete();
    await propRef
      .update({ favoritesCount: FieldValue.increment(-1) })
      .catch(() => {});
    return NextResponse.json({ ok: true, favorited: false });
  }

  await favRef.set({
    userId: auth.user.uid,
    propertyId,
    createdAt: new Date().toISOString(),
  });
  await propRef
    .update({ favoritesCount: FieldValue.increment(1) })
    .catch(() => {});

  return NextResponse.json({ ok: true, favorited: true });
}
