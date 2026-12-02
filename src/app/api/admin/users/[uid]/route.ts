import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { AccountStatus, UserProfile } from "@/types/domain";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ uid: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { uid } = await context.params;
  if (uid === auth.user.uid) {
    return NextResponse.json(
      { error: "لا يمكن تعديل حالة حساب المدير العام نفسه." },
      { status: 400 }
    );
  }

  let body: { accountStatus?: unknown };
  try {
    body = (await request.json()) as { accountStatus?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const nextStatus = body.accountStatus as AccountStatus;
  if (!["active", "suspended"].includes(nextStatus)) {
    return NextResponse.json({ error: "حالة الحساب غير صالحة." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const userRef = admin.db.collection(COLLECTIONS.USERS).doc(uid);
  const snap = await userRef.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "المستخدم غير موجود." }, { status: 404 });
  }

  const target = snap.data() as UserProfile;
  if (target.role === "super_admin") {
    return NextResponse.json(
      { error: "لا يمكن إيقاف حساب المدير العام." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  await userRef.update({ accountStatus: nextStatus, updatedAt: nowIso });

  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: `user_status_${nextStatus}`,
    targetCollection: COLLECTIONS.USERS,
    targetId: uid,
    summary: `تغيير حالة حساب ${target.displayName} (${target.email}) إلى ${nextStatus}.`,
  });

  return NextResponse.json({ ok: true, uid, accountStatus: nextStatus });
}
