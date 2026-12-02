import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { executePromoCampaign } from "@/lib/notifications/service";
import type { PromoCampaign } from "@/types/domain";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  let body: { action?: unknown };
  try {
    body = (await request.json()) as { action?: unknown };
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const ref = admin.db.collection(COLLECTIONS.PROMO_CAMPAIGNS).doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "الحملة غير موجودة." }, { status: 404 });
  }

  const campaign = snap.data() as PromoCampaign;

  if (body.action === "cancel") {
    if (campaign.status !== "scheduled") {
      return NextResponse.json(
        { error: "يمكن إلغاء الحملات المجدولة فقط." },
        { status: 400 }
      );
    }
    await ref.update({
      status: "cancelled",
      updatedAt: new Date().toISOString(),
    });
    await writeAuditLog({
      actorUid: auth.user.uid,
      actorRole: "super_admin",
      action: "promo_campaign_cancelled",
      targetCollection: COLLECTIONS.PROMO_CAMPAIGNS,
      targetId: id,
      summary: `إلغاء الحملة الترويجية المجدولة: ${campaign.title}.`,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "send_now") {
    const executed = await executePromoCampaign(id);
    if (!executed) {
      return NextResponse.json(
        { error: "تعذر تنفيذ الحملة؛ ربما أُرسلت مسبقاً." },
        { status: 409 }
      );
    }
    await writeAuditLog({
      actorUid: auth.user.uid,
      actorRole: "super_admin",
      action: "promo_campaign_sent_manual",
      targetCollection: COLLECTIONS.PROMO_CAMPAIGNS,
      targetId: id,
      summary: `تشغيل فوري لحملة مجدولة: ${campaign.title}.`,
    });
    return NextResponse.json({ ok: true, campaign: executed });
  }

  return NextResponse.json({ error: "إجراء غير مدعوم." }, { status: 400 });
}
