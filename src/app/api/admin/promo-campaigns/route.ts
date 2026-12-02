import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  dispatchNotification,
  executePromoCampaign,
} from "@/lib/notifications/service";
import type { PromoCampaign, PromoTargetAudience } from "@/types/domain";

const VALID_AUDIENCES: PromoTargetAudience[] = [
  "all",
  "customer",
  "owner",
  "office",
];

function sanitizeInternalLink(raw: unknown): string {
  if (typeof raw !== "string") return "/notifications";
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/notifications";
  }
  return trimmed.slice(0, 200);
}

function sanitizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("https://")) return null;
  return trimmed.slice(0, 500);
}

export async function GET() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices()!;
  const snap = await admin.db
    .collection(COLLECTIONS.PROMO_CAMPAIGNS)
    .orderBy("createdAt", "desc")
    .limit(40)
    .get();

  const campaigns = snap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as PromoCampaign
  );

  return NextResponse.json({ campaigns });
}

export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: {
    mode?: unknown; // "test_self" | "send_now" | "schedule"
    title?: unknown;
    body?: unknown;
    imageUrl?: unknown;
    link?: unknown;
    targetAudience?: unknown;
    scheduledAt?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const title =
    typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
  const messageBody =
    typeof body.body === "string" ? body.body.trim().slice(0, 500) : "";
  const imageUrl = sanitizeImageUrl(body.imageUrl);
  const link = sanitizeInternalLink(body.link);
  const mode = typeof body.mode === "string" ? body.mode : "send_now";
  const targetAudience = VALID_AUDIENCES.includes(
    body.targetAudience as PromoTargetAudience
  )
    ? (body.targetAudience as PromoTargetAudience)
    : "all";

  if (!title || !messageBody) {
    return NextResponse.json(
      { error: "عنوان الإشعار ونص الرسالة مطلوبان." },
      { status: 400 }
    );
  }

  if (mode === "test_self") {
    const result = await dispatchNotification({
      recipientUid: auth.user.uid,
      eventType: "promotional_campaign",
      title: `[تجريبي] ${title}`,
      body: messageBody,
      imageUrl,
      link,
      dedupeKey: `promo_test_${Date.now()}`,
    });

    return NextResponse.json({
      ok: true,
      mode: "test_self",
      result,
    });
  }

  const admin = getAdminServices()!;
  const nowIso = new Date().toISOString();
  let scheduledAtIso: string | null = null;

  if (mode === "schedule") {
    const rawSched =
      typeof body.scheduledAt === "string" ? body.scheduledAt.trim() : "";
    const parsed = Date.parse(rawSched);
    if (!rawSched || Number.isNaN(parsed) || parsed <= Date.now()) {
      return NextResponse.json(
        { error: "يرجى اختيار وقت جدولة مستقبلي صالح." },
        { status: 400 }
      );
    }
    scheduledAtIso = new Date(parsed).toISOString();
  }

  const campaignRef = admin.db.collection(COLLECTIONS.PROMO_CAMPAIGNS).doc();
  const record: Omit<PromoCampaign, "id"> = {
    title,
    body: messageBody,
    imageUrl,
    link,
    targetAudience,
    status: "scheduled",
    scheduledAt: scheduledAtIso,
    sentAt: null,
    targetedCount: 0,
    inAppSentCount: 0,
    pushSuccessCount: 0,
    pushFailureCount: 0,
    invalidTokensRemoved: 0,
    errorSummary: null,
    createdByAdminUid: auth.user.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await campaignRef.set(record);

  if (mode === "schedule") {
    await writeAuditLog({
      actorUid: auth.user.uid,
      actorRole: "super_admin",
      action: "promo_campaign_scheduled",
      targetCollection: COLLECTIONS.PROMO_CAMPAIGNS,
      targetId: campaignRef.id,
      summary: `جدولة حملة ترويجية: ${title} (${targetAudience}) في ${scheduledAtIso}.`,
    });
    return NextResponse.json(
      { ok: true, mode: "schedule", campaign: { id: campaignRef.id, ...record } },
      { status: 201 }
    );
  }

  const executed = await executePromoCampaign(campaignRef.id);
  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: "promo_campaign_sent",
    targetCollection: COLLECTIONS.PROMO_CAMPAIGNS,
    targetId: campaignRef.id,
    summary: `إرسال حملة ترويجية: ${title} (${targetAudience}) — المستهدفون: ${executed?.targetedCount ?? 0}.`,
  });

  return NextResponse.json(
    { ok: true, mode: "send_now", campaign: executed },
    { status: 201 }
  );
}
