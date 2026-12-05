import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";

interface TokenBody {
  token?: unknown;
}

export async function POST(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices();
  if (!admin) {
    return NextResponse.json(
      { error: "إعدادات Firebase Admin غير مكتملة." },
      { status: 503 }
    );
  }

  let body: TokenBody;
  try {
    body = (await request.json()) as TokenBody;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (token.length < 20 || token.length > 512) {
    return NextResponse.json(
      { error: "رمز الإشعارات غير صالح." },
      { status: 400 }
    );
  }

  await admin.db
    .collection(COLLECTIONS.USERS)
    .doc(auth.user.uid)
    .update({
      fcmTokens: FieldValue.arrayUnion(token),
      "notificationPrefs.pushEnabled": true,
      updatedAt: new Date().toISOString(),
    });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices();
  if (!admin) {
    return NextResponse.json(
      { error: "إعدادات Firebase Admin غير مكتملة." },
      { status: 503 }
    );
  }

  let body: TokenBody & { tokenOnly?: unknown } = {};
  try {
    body = (await request.json()) as TokenBody & { tokenOnly?: unknown };
  } catch {
    // Allow clearing pushEnabled without a token payload
  }

  const token = typeof body.token === "string" ? body.token.trim() : "";
  const tokenOnly = Boolean(body.tokenOnly);
  const updates: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };

  if (!tokenOnly) {
    updates["notificationPrefs.pushEnabled"] = false;
  }

  if (token) {
    updates.fcmTokens = FieldValue.arrayRemove(token);
  }

  await admin.db
    .collection(COLLECTIONS.USERS)
    .doc(auth.user.uid)
    .update(updates);

  return NextResponse.json({ ok: true });
}
