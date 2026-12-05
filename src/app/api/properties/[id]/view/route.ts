import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || id.length > 128) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const ip = getClientIp(request);
  const ipLimit = checkRateLimit({
    key: `view:ip:${ip}`,
    limit: 30,
    windowMs: 60_000,
  });
  const propLimit = checkRateLimit({
    key: `view:${ip}:${id}`,
    limit: 2,
    windowMs: 10 * 60_000,
  });

  if (!ipLimit.allowed || !propLimit.allowed) {
    return NextResponse.json({ ok: true, deduplicated: true });
  }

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
