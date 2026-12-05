import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { requireServerUser, writeAuditLog } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/security/rate-limit";
import { normalizeOfficeSlug } from "@/lib/utils";
import type { RealEstateOffice } from "@/types/domain";

interface UpdateOfficeBody {
  name?: unknown;
  responsibleName?: unknown;
  phone?: unknown;
  whatsapp?: unknown;
  governorate?: unknown;
  district?: unknown;
  address?: unknown;
  licenseNumber?: unknown;
  establishedYear?: unknown;
  bio?: unknown;
  services?: unknown;
  logoUrl?: unknown;
  coverUrl?: unknown;
  lat?: unknown;
  lng?: unknown;
  slug?: unknown;
  resubmit?: unknown;
}

function safeCloudinaryOrNull(val: unknown): string | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === "") return null;
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  if (!trimmed.startsWith("https://res.cloudinary.com/")) return undefined;
  return trimmed.slice(0, 500);
}

export async function PATCH(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { profile } = auth.user;
  if (profile.role !== "office" || !profile.officeId) {
    return NextResponse.json(
      { error: "تعديل ملف المكتب متاح لحسابات المكاتب العقارية فقط." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit({
    key: `offices:me:${profile.uid}`,
    limit: 20,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  let body: UpdateOfficeBody;
  try {
    body = (await request.json()) as UpdateOfficeBody;
  } catch {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const officeRef = admin.db.collection(COLLECTIONS.OFFICES).doc(profile.officeId);
  const officeSnap = await officeRef.get();
  if (!officeSnap.exists) {
    return NextResponse.json({ error: "ملف المكتب غير موجود." }, { status: 404 });
  }

  const existing = { id: officeSnap.id, ...officeSnap.data() } as RealEstateOffice;
  if (existing.ownerUid !== profile.uid) {
    return NextResponse.json({ error: "غير مصرح بتعديل هذا المكتب." }, { status: 403 });
  }

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = { updatedAt: nowIso };

  if (typeof body.name === "string" && body.name.trim().length >= 2) {
    updates.name = body.name.trim().slice(0, 100);
  }
  if (typeof body.responsibleName === "string") {
    updates.responsibleName = body.responsibleName.trim().slice(0, 80);
  }
  if (typeof body.phone === "string") {
    updates.phone = body.phone.trim().slice(0, 30);
  }
  if (typeof body.whatsapp === "string") {
    updates.whatsapp = body.whatsapp.trim().slice(0, 30);
  }
  if (typeof body.governorate === "string" && body.governorate.trim()) {
    updates.governorate = body.governorate.trim().slice(0, 60);
  }
  if (typeof body.district === "string" && body.district.trim()) {
    updates.district = body.district.trim().slice(0, 60);
  }
  if (typeof body.address === "string") {
    updates.address = body.address.trim().slice(0, 160);
  }
  if (typeof body.licenseNumber === "string") {
    updates.licenseNumber = body.licenseNumber.trim().slice(0, 50);
  }
  if (body.establishedYear !== undefined) {
    if (body.establishedYear === null || body.establishedYear === "") {
      updates.establishedYear = null;
    } else {
      const y = Number(body.establishedYear);
      if (Number.isFinite(y) && y >= 1950 && y <= new Date().getFullYear()) {
        updates.establishedYear = Math.round(y);
      }
    }
  }
  if (typeof body.bio === "string") {
    updates.bio = body.bio.trim().slice(0, 800);
  }
  if (Array.isArray(body.services)) {
    updates.services = body.services
      .filter((s): s is string => typeof s === "string")
      .map((s) => s.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 12);
  }

  const nextLogo = safeCloudinaryOrNull(body.logoUrl);
  if (nextLogo !== undefined) updates.logoUrl = nextLogo;
  const nextCover = safeCloudinaryOrNull(body.coverUrl);
  if (nextCover !== undefined) updates.coverUrl = nextCover;

  if (body.lat !== undefined || body.lng !== undefined) {
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
      updates.location = { lat, lng };
    } else if (body.lat === null && body.lng === null) {
      updates.location = null;
    }
  }

  // Controlled slug modification with collision check & previousSlugs redirect preservation
  if (typeof body.slug === "string") {
    const requestedSlug = normalizeOfficeSlug(body.slug);
    if (requestedSlug.length < 3) {
      return NextResponse.json(
        { error: "الرابط المختصر للمكتب يجب أن يكون 3 أحرف على الأقل." },
        { status: 400 }
      );
    }
    if (requestedSlug !== existing.slug) {
      const [currentCollision, historyCollision] = await Promise.all([
        admin.db
          .collection(COLLECTIONS.OFFICES)
          .where("slug", "==", requestedSlug)
          .limit(1)
          .get(),
        admin.db
          .collection(COLLECTIONS.OFFICES)
          .where("previousSlugs", "array-contains", requestedSlug)
          .limit(1)
          .get(),
      ]);

      const collidesCurrent =
        !currentCollision.empty && currentCollision.docs[0].id !== existing.id;
      const collidesHistory =
        !historyCollision.empty && historyCollision.docs[0].id !== existing.id;

      if (collidesCurrent || collidesHistory) {
        return NextResponse.json(
          { error: "هذا الرابط المختصر مستخدم لمكتب آخر، يرجى اختيار اسم مختلف." },
          { status: 409 }
        );
      }

      updates.slug = requestedSlug;
      updates.previousSlugs = FieldValue.arrayUnion(existing.slug);
    }
  }

  // Allow rejected office owner to resubmit application for review (never self-approve)
  let resubmitted = false;
  if (body.resubmit === true && existing.status === "rejected") {
    resubmitted = true;
    updates.status = "pending_approval";
    updates.verifiedByAdmin = false;
    updates.rejectionReason = null;
  }

  await officeRef.update(updates);

  if (resubmitted) {
    await admin.db.collection(COLLECTIONS.USERS).doc(profile.uid).update({
      accountStatus: "pending_approval",
      updatedAt: nowIso,
    });
    try {
      const userRecord = await admin.auth.getUser(profile.uid);
      await admin.auth.setCustomUserClaims(profile.uid, {
        ...(userRecord.customClaims ?? {}),
        role: "office",
        officeStatus: "pending_approval",
        officeId: existing.id,
      });
    } catch {
      // Non-fatal custom claim update
    }

    try {
      const superAdminSnap = await admin.db
        .collection(COLLECTIONS.USERS)
        .where("role", "==", "super_admin")
        .limit(1)
        .get();
      const adminUid = superAdminSnap.docs[0]?.id;
      if (adminUid) {
        await dispatchNotification({
          recipientUid: adminUid,
          eventType: "listing_approved",
          title: "إعادة تقديم طلب اعتماد مكتب عقاري",
          body: `أعاد مكتب «${String(updates.name ?? existing.name)}» إرسال بياناته للمراجعة.`,
          link: "/dashboard/admin",
          dedupeKey: `office_resubmit:${existing.id}:${nowIso.slice(0, 16)}`,
        });
      }
    } catch {
      // Non-fatal notification
    }
  }

  await writeAuditLog({
    actorUid: profile.uid,
    actorRole: "office",
    action: resubmitted ? "office_resubmitted" : "office_profile_updated",
    targetCollection: COLLECTIONS.OFFICES,
    targetId: existing.id,
    summary: resubmitted
      ? `إعادة إرسال طلب اعتماد مكتب «${String(updates.name ?? existing.name)}» للمراجعة.`
      : `تحديث بيانات ملف مكتب «${String(updates.name ?? existing.name)}».`,
    metadata: {
      officeId: existing.id,
      slugUpdated: Boolean(updates.slug),
      resubmitted,
    },
  });

  const refreshed = await officeRef.get();
  return NextResponse.json({
    ok: true,
    office: { id: refreshed.id, ...refreshed.data() } as RealEstateOffice,
  });
}
