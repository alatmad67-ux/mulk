import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { isRegisterableRole } from "@/lib/auth/roles";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { slugifyOfficeName } from "@/lib/utils";
import type {
  AccountStatus,
  RealEstateOffice,
  UserProfile,
  UserRole,
} from "@/types/domain";

interface PatchUserBody {
  accountStatus?: unknown;
  role?: unknown;
  officeDetails?: {
    name?: string;
    district?: string;
    licenseNumber?: string;
    address?: string;
    phone?: string;
    bio?: string;
  };
}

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
      { error: "لا يمكن تعديل صلاحية أو حالة حساب المدير العام نفسه." },
      { status: 400 }
    );
  }

  let body: PatchUserBody;
  try {
    body = (await request.json()) as PatchUserBody;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const admin = getAdminServices()!;
  const userRef = admin.db.collection(COLLECTIONS.USERS).doc(uid);
  const snap = await userRef.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "المستخدم غير موجود." }, { status: 404 });
  }

  const target = { uid: snap.id, ...snap.data() } as UserProfile;
  if (target.role === "super_admin") {
    return NextResponse.json(
      { error: "لا يمكن تعديل صلاحية أو إيقاف حساب المدير العام الوحيد." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  const updates: Partial<UserProfile> = { updatedAt: nowIso };
  const oldRole: UserRole = target.role;
  let roleChanged = false;

  if (body.accountStatus !== undefined) {
    const nextStatus = body.accountStatus as AccountStatus;
    if (!["active", "suspended"].includes(nextStatus)) {
      return NextResponse.json(
        { error: "حالة الحساب غير صالحة." },
        { status: 400 }
      );
    }
    updates.accountStatus = nextStatus;
  }

  if (body.role !== undefined) {
    if (body.role === "super_admin") {
      return NextResponse.json(
        { error: "لا يمكن إنشاء أو ترقية مدير عام ثانٍ." },
        { status: 403 }
      );
    }
    if (!isRegisterableRole(body.role)) {
      return NextResponse.json(
        { error: "نوع الحساب المطلوب غير صالح." },
        { status: 400 }
      );
    }

    const nextRole = body.role;
    if (nextRole !== oldRole) {
      roleChanged = true;
      updates.role = nextRole;
      updates.accountStatus =
        target.accountStatus === "suspended" ? "suspended" : "active";

      if (nextRole === "office") {
        if (target.officeId) {
          const officeRef = admin.db
            .collection(COLLECTIONS.OFFICES)
            .doc(target.officeId);
          const officeSnap = await officeRef.get();
          if (officeSnap.exists) {
            await officeRef.update({
              status: "active",
              verifiedByAdmin: true,
              updatedAt: nowIso,
            });
          }
        } else {
          const officeName = (body.officeDetails?.name ?? "").trim();
          const officeDistrict = (body.officeDetails?.district ?? "").trim();
          if (officeName.length < 2 || !officeDistrict) {
            return NextResponse.json(
              {
                error:
                  "يرجى إدخال اسم المكتب والمنطقة لإكمال تحويل الحساب إلى مكتب عقاري.",
              },
              { status: 400 }
            );
          }

          const officeId = admin.db.collection(COLLECTIONS.OFFICES).doc().id;
          const officeRecord: RealEstateOffice = {
            id: officeId,
            ownerUid: uid,
            name: officeName.slice(0, 100),
            slug: slugifyOfficeName(officeName, uid),
            licenseNumber: (body.officeDetails?.licenseNumber ?? "")
              .trim()
              .slice(0, 50),
            district: officeDistrict.slice(0, 60),
            address: (body.officeDetails?.address ?? "").trim().slice(0, 160),
            phone: (body.officeDetails?.phone ?? target.phone ?? "")
              .trim()
              .slice(0, 30),
            whatsapp: (body.officeDetails?.phone ?? target.phone ?? "")
              .trim()
              .slice(0, 30),
            bio: (body.officeDetails?.bio ?? "").trim().slice(0, 600),
            logoUrl: null,
            coverUrl: null,
            status: "active",
            verifiedByAdmin: true,
            commissionAgreement: null,
            stats: { activeListings: 0, completedDeals: 0 },
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          await admin.db
            .collection(COLLECTIONS.OFFICES)
            .doc(officeId)
            .set(officeRecord);
          updates.officeId = officeId;
        }
      }
    }
  }

  await userRef.update(updates);

  if (roleChanged && updates.role) {
    try {
      const userRecord = await admin.auth.getUser(uid);
      await admin.auth.setCustomUserClaims(uid, {
        ...(userRecord.customClaims ?? {}),
        role: updates.role,
      });
    } catch {
      // Non-fatal if user record missing in auth emulator
    }

    await writeAuditLog({
      actorUid: auth.user.uid,
      actorRole: "super_admin",
      action: "admin_change_user_role",
      targetCollection: COLLECTIONS.USERS,
      targetId: uid,
      summary: `تغيير صلاحية ${target.displayName} (${target.email}) من ${oldRole} إلى ${updates.role}.`,
      metadata: {
        targetUid: uid,
        oldRole,
        newRole: updates.role,
      },
    });
  } else if (updates.accountStatus) {
    await writeAuditLog({
      actorUid: auth.user.uid,
      actorRole: "super_admin",
      action: `user_status_${updates.accountStatus}`,
      targetCollection: COLLECTIONS.USERS,
      targetId: uid,
      summary: `تغيير حالة حساب ${target.displayName} (${target.email}) إلى ${updates.accountStatus}.`,
    });
  }

  return NextResponse.json({
    ok: true,
    uid,
    role: updates.role ?? target.role,
    accountStatus: updates.accountStatus ?? target.accountStatus,
  });
}
