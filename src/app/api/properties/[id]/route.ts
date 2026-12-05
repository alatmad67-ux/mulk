import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import {
  getServerSessionUser,
  requireServerUser,
  writeAuditLog,
} from "@/lib/auth/server";
import { matchPropertyWithOpenRequests } from "@/lib/data/matching";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import type {
  AvailabilityStatus,
  ModerationStatus,
  PropertyImageRecord,
  PropertyListing,
} from "@/types/domain";

const VALID_AVAILABILITY: AvailabilityStatus[] = [
  "available",
  "reserved",
  "sold",
  "rented",
  "archived",
];

function canManageProperty(
  user: { uid: string; role: string; officeId: string | null },
  property: PropertyListing
): boolean {
  if (user.role === "super_admin") return true;
  if (property.ownerUid === user.uid) return true;
  if (user.role === "office" && user.officeId && property.officeId === user.officeId) {
    return true;
  }
  return false;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const admin = getAdminServices();
  if (!admin) {
    return NextResponse.json(
      { error: "خدمة قاعدة البيانات غير مهيأة." },
      { status: 503 }
    );
  }

  try {
    const propSnap = await admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .doc(id)
      .get();
    if (!propSnap.exists) {
      return NextResponse.json({ error: "العقار غير موجود." }, { status: 404 });
    }

    const property = { id: propSnap.id, ...propSnap.data() } as PropertyListing;
    const sessionUser = await getServerSessionUser();
    const isOwnerOrAdmin = sessionUser
      ? canManageProperty(
          {
            uid: sessionUser.uid,
            role: sessionUser.profile.role,
            officeId: sessionUser.profile.officeId,
          },
          property
        )
      : false;

    if (property.moderationStatus !== "approved" && !isOwnerOrAdmin) {
      return NextResponse.json(
        { error: "غير مصرح بعرض هذا العقار." },
        { status: 403 }
      );
    }

    const imagesSnap = await admin.db
      .collection(COLLECTIONS.PROPERTY_IMAGES)
      .where("propertyId", "==", id)
      .get();

    const images = imagesSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as PropertyImageRecord)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return NextResponse.json({ property, images });
  } catch {
    return NextResponse.json(
      { error: "تعذر تحميل بيانات العقار من قاعدة البيانات." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const admin = getAdminServices()!;
  const propRef = admin.db.collection(COLLECTIONS.PROPERTIES).doc(id);
  const propSnap = await propRef.get();

  if (!propSnap.exists) {
    return NextResponse.json({ error: "العقار غير موجود." }, { status: 404 });
  }

  const existing = { id: propSnap.id, ...propSnap.data() } as PropertyListing;
  const { profile } = auth.user;

  if (
    !canManageProperty(
      { uid: profile.uid, role: profile.role, officeId: profile.officeId },
      existing
    )
  ) {
    return NextResponse.json(
      { error: "لا تملك صلاحية تعديل هذا العقار." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const update: Partial<PropertyListing> = { updatedAt: nowIso };
  let editedCoreFields = false;

  if (typeof body.title === "string" && body.title.trim().length >= 4) {
    update.title = body.title.trim().slice(0, 140);
    editedCoreFields = true;
  }
  if (typeof body.description === "string") {
    update.description = body.description.trim().slice(0, 4000);
    editedCoreFields = true;
  }
  if (typeof body.district === "string" && body.district.trim()) {
    update.district = body.district.trim().slice(0, 80);
    editedCoreFields = true;
  }
  if (typeof body.addressDetails === "string") {
    update.addressDetails = body.addressDetails.trim().slice(0, 200);
  }
  if (body.priceIqd !== undefined && Number.isFinite(Number(body.priceIqd))) {
    update.priceIqd = Math.max(0, Math.round(Number(body.priceIqd)));
    editedCoreFields = true;
  }
  if (typeof body.isNegotiable === "boolean") {
    update.isNegotiable = body.isNegotiable;
  }
  if (body.areaSqm !== undefined && Number.isFinite(Number(body.areaSqm)) && Number(body.areaSqm) > 0) {
    update.areaSqm = Math.round(Number(body.areaSqm));
    editedCoreFields = true;
  }
  if (body.bedrooms !== undefined) {
    update.bedrooms = body.bedrooms === null || body.bedrooms === "" ? null : Math.max(0, Math.round(Number(body.bedrooms)));
  }
  if (body.bathrooms !== undefined) {
    update.bathrooms = body.bathrooms === null || body.bathrooms === "" ? null : Math.max(0, Math.round(Number(body.bathrooms)));
  }
  if (body.floors !== undefined) {
    update.floors = body.floors === null || body.floors === "" ? null : Math.max(0, Math.round(Number(body.floors)));
  }
  if (Array.isArray(body.features)) {
    update.features = body.features.filter((f): f is string => typeof f === "string").slice(0, 20);
  }

  const validImages = Array.isArray(body.images)
    ? body.images
        .filter(
          (img): img is {
            publicId?: string;
            secureUrl?: string;
            width?: number;
            height?: number;
            format?: string;
            bytes?: number;
          } =>
            typeof img === "object" &&
            img !== null &&
            typeof (img as { secureUrl?: unknown }).secureUrl === "string" &&
            String((img as { secureUrl: string }).secureUrl).startsWith(
              "https://res.cloudinary.com/"
            )
        )
        .slice(0, 15)
    : null;

  if (validImages !== null) {
    update.coverImageUrl = validImages[0]?.secureUrl ?? null;
    editedCoreFields = true;
  }

  // Availability updates
  const prevAvailability = existing.availabilityStatus;
  if (
    typeof body.availabilityStatus === "string" &&
    VALID_AVAILABILITY.includes(body.availabilityStatus as AvailabilityStatus)
  ) {
    update.availabilityStatus = body.availabilityStatus as AvailabilityStatus;
    update.lastAvailabilityConfirmedAt = nowIso;
  }

  // Submission / moderation transitions
  if (body.submitAction === "submit" && existing.moderationStatus !== "approved") {
    update.moderationStatus = "pending_review";
  } else if (body.submitAction === "draft" && profile.role !== "super_admin") {
    update.moderationStatus = "draft";
  } else if (
    profile.role !== "super_admin" &&
    editedCoreFields &&
    existing.moderationStatus === "approved"
  ) {
    // Re-review required when non-admin edits an already published listing
    update.moderationStatus = "pending_review";
  }

  if (profile.role === "super_admin") {
    if (typeof body.isFeatured === "boolean") {
      update.isFeatured = body.isFeatured;
    }
    if (
      typeof body.moderationStatus === "string" &&
      ["draft", "pending_review", "approved", "rejected", "changes_requested"].includes(
        body.moderationStatus
      )
    ) {
      update.moderationStatus = body.moderationStatus as ModerationStatus;
      if (body.moderationStatus === "approved" && !existing.publishedAt) {
        update.publishedAt = nowIso;
      }
    }
  }

  await propRef.update(update);

  if (validImages !== null) {
    const oldImgsSnap = await admin.db
      .collection(COLLECTIONS.PROPERTY_IMAGES)
      .where("propertyId", "==", id)
      .get();
    const imgBatch = admin.db.batch();
    oldImgsSnap.docs.forEach((d) => imgBatch.delete(d.ref));
    validImages.forEach((img, index) => {
      const imgRef = admin.db.collection(COLLECTIONS.PROPERTY_IMAGES).doc();
      imgBatch.set(imgRef, {
        propertyId: id,
        ownerUid: existing.ownerUid,
        publicId: String(img.publicId ?? ""),
        secureUrl: String(img.secureUrl),
        width: Number(img.width) || 1200,
        height: Number(img.height) || 800,
        format: String(img.format ?? "webp"),
        bytes: Number(img.bytes) || 0,
        order: index,
        isCover: index === 0,
        caption: "",
        createdAt: nowIso,
      });
    });
    await imgBatch.commit();
  }

  const updated = { ...existing, ...update };

  if (
    update.availabilityStatus &&
    update.availabilityStatus !== prevAvailability
  ) {
    if (
      (update.availabilityStatus === "sold" ||
        update.availabilityStatus === "rented") &&
      existing.officeId
    ) {
      await admin.db
        .collection(COLLECTIONS.OFFICES)
        .doc(existing.officeId)
        .update({
          "stats.completedDeals": FieldValue.increment(1),
          updatedAt: nowIso,
        })
        .catch(() => {});
    }

    await dispatchNotification({
      recipientUid: existing.ownerUid,
      eventType: "property_status_changed",
      title: "تحديث حالة توفر العقار",
      body: `تم تحديث حالة «${existing.title}» إلى ${update.availabilityStatus}.`,
      link: `/properties/${id}`,
      dedupeKey: `avail_${id}_${update.availabilityStatus}_${nowIso.slice(0, 13)}`,
    });
  }

  if (
    update.moderationStatus === "approved" &&
    existing.moderationStatus !== "approved"
  ) {
    await matchPropertyWithOpenRequests(updated);
  }

  if (profile.role === "super_admin") {
    await writeAuditLog({
      actorUid: profile.uid,
      actorRole: "super_admin",
      action: "admin_update_property",
      targetCollection: COLLECTIONS.PROPERTIES,
      targetId: id,
      summary: `تعديل العقار «${updated.title}» من لوحة الإدارة.`,
    });
  }

  return NextResponse.json({ ok: true, property: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const admin = getAdminServices()!;
  const propRef = admin.db.collection(COLLECTIONS.PROPERTIES).doc(id);
  const propSnap = await propRef.get();

  if (!propSnap.exists) {
    return NextResponse.json({ error: "العقار غير موجود." }, { status: 404 });
  }

  const existing = { id: propSnap.id, ...propSnap.data() } as PropertyListing;
  const { profile } = auth.user;

  if (
    !canManageProperty(
      { uid: profile.uid, role: profile.role, officeId: profile.officeId },
      existing
    )
  ) {
    return NextResponse.json(
      { error: "لا تملك صلاحية حذف هذا العقار." },
      { status: 403 }
    );
  }

  if (
    profile.role !== "super_admin" &&
    existing.moderationStatus === "approved"
  ) {
    return NextResponse.json(
      { error: "لا يمكن حذف إعلان منشور؛ يمكنك أرشفته أو التواصل مع الإدارة." },
      { status: 403 }
    );
  }

  const imagesSnap = await admin.db
    .collection(COLLECTIONS.PROPERTY_IMAGES)
    .where("propertyId", "==", id)
    .get();

  const batch = admin.db.batch();
  imagesSnap.docs.forEach((doc) => batch.delete(doc.ref));
  batch.delete(propRef);
  await batch.commit();

  if (profile.role === "super_admin") {
    await writeAuditLog({
      actorUid: profile.uid,
      actorRole: "super_admin",
      action: "admin_delete_property",
      targetCollection: COLLECTIONS.PROPERTIES,
      targetId: id,
      summary: `حذف العقار «${existing.title}».`,
    });
  }

  return NextResponse.json({ ok: true });
}
