import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const admin = getAdminServices();
  if (!admin) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  try {
    const ref = admin.db.collection(COLLECTIONS.PROPERTIES).doc(id);
    await ref.update({
      viewsCount: FieldValue.increment(1),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
}
