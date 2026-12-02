import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ requestId: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { requestId } = await context.params;
  let body: { status?: unknown };
  try {
    body = (await request.json()) as { status?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  if (
    typeof body.status !== "string" ||
    !["open", "matched", "closed"].includes(body.status)
  ) {
    return NextResponse.json({ error: "حالة الطلب غير صالحة." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const ref = admin.db.collection(COLLECTIONS.PROPERTY_REQUESTS).doc(requestId);
  await ref.update({
    status: body.status,
    updatedAt: new Date().toISOString(),
  });

  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: "admin_update_property_request",
    targetCollection: COLLECTIONS.PROPERTY_REQUESTS,
    targetId: requestId,
    summary: `تحديث حالة طلب عقار إلى ${body.status}.`,
  });

  return NextResponse.json({ ok: true });
}
