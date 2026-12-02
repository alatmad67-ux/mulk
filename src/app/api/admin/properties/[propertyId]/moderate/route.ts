import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { fetchPlatformSettings } from "@/lib/data/public-queries";
import { matchPropertyWithOpenRequests } from "@/lib/data/matching";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import type { ModerationStatus, PropertyListing } from "@/types/domain";

interface ModerateBody {
  moderationStatus?: unknown;
  moderationNotes?: unknown;
  isFeatured?: unknown;
}

const ALLOWED_MODERATION: ModerationStatus[] = [
  "approved",
  "rejected",
  "changes_requested",
  "pending_review",
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ propertyId: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { propertyId } = await context.params;
  let body: ModerateBody;
  try {
    body = (await request.json()) as ModerateBody;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const nextModeration = body.moderationStatus as ModerationStatus;
  if (!ALLOWED_MODERATION.includes(nextModeration)) {
    return NextResponse.json(
      { error: "حالة المراجعة المطلوبة غير صالحة." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const propertyRef = admin.db.collection(COLLECTIONS.PROPERTIES).doc(propertyId);
  const propertySnap = await propertyRef.get();

  if (!propertySnap.exists) {
    return NextResponse.json({ error: "العقار غير موجود." }, { status: 404 });
  }

  const property = propertySnap.data() as PropertyListing;
  const settings = await fetchPlatformSettings();
  const reminderDays = settings.data.availabilityReminderDays || 30;
  const now = new Date();
  const nowIso = now.toISOString();
  const nextReminderIso = new Date(
    now.getTime() + reminderDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const notes =
    typeof body.moderationNotes === "string"
      ? body.moderationNotes.trim().slice(0, 500)
      : null;

  const updates: Partial<PropertyListing> = {
    moderationStatus: nextModeration,
    moderationNotes: notes,
    updatedAt: nowIso,
  };

  if (typeof body.isFeatured === "boolean") {
    updates.isFeatured = body.isFeatured;
  }

  if (nextModeration === "approved") {
    updates.publishedAt = property.publishedAt ?? nowIso;
    updates.lastAvailabilityConfirmedAt = nowIso;
    updates.nextAvailabilityReminderAt = nextReminderIso;
  }

  await propertyRef.update(updates);

  if (nextModeration === "approved") {
    await matchPropertyWithOpenRequests({ ...property, ...updates });
  }

  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: `property_moderation_${nextModeration}`,
    targetCollection: COLLECTIONS.PROPERTIES,
    targetId: propertyId,
    summary: `مراجعة إعلان «${property.title}» بالحالة: ${nextModeration}.`,
    metadata: {
      moderationStatus: nextModeration,
      notes,
    },
  });

  await dispatchNotification({
    recipientUid: property.ownerUid,
    eventType:
      nextModeration === "approved" ? "listing_approved" : "listing_rejected",
    title:
      nextModeration === "approved"
        ? "تمت الموافقة على نشر إعلانك العقاري"
        : "ملاحظات مراجعة على إعلانك العقاري",
    body:
      nextModeration === "approved"
        ? `تم اعتماد ونشر إعلان «${property.title}» في منصة مُلك.`
        : `حالة إعلان «${property.title}»: ${nextModeration}${notes ? ` — ${notes}` : ""}`,
    link:
      property.ownerRole === "office"
        ? "/dashboard/office"
        : "/dashboard/owner",
    dedupeKey: `property_mod:${propertyId}:${nextModeration}:${nowIso.slice(0, 13)}`,
  });

  return NextResponse.json({
    ok: true,
    propertyId,
    moderationStatus: nextModeration,
  });
}
