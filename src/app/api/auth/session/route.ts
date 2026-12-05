import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ensureSuperAdminBootstrap,
  isEligibleBootstrapIdentity,
} from "@/lib/auth/bootstrap";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { isRegisterableRole } from "@/lib/auth/roles";
import {
  getServerSessionUser,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  writeAuditLog,
} from "@/lib/auth/server";
import {
  buildRateLimitResponse,
  checkRateLimit,
  getClientIp,
} from "@/lib/security/rate-limit";
import { slugifyOfficeName } from "@/lib/utils";
import type { RealEstateOffice, UserProfile, UserRole } from "@/types/domain";

interface SessionPostBody {
  idToken?: string;
  requestedRole?: unknown;
  displayName?: string;
  phone?: string;
  officeDetails?: {
    name?: string;
    licenseNumber?: string;
    district?: string;
    address?: string;
    phone?: string;
    whatsapp?: string;
    bio?: string;
  };
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit({
    key: `auth:session:${ip}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  const admin = getAdminServices();
  if (!admin) {
    return NextResponse.json(
      {
        error: "خدمة المصادقة غير متوفرة مؤقتاً، يرجى المحاولة لاحقاً.",
      },
      { status: 503 }
    );
  }

  let body: SessionPostBody;
  try {
    body = (await request.json()) as SessionPostBody;
  } catch {
    return NextResponse.json(
      { error: "صيغة الطلب غير صالحة." },
      { status: 400 }
    );
  }

  const idToken = typeof body.idToken === "string" ? body.idToken.trim() : "";
  if (!idToken) {
    return NextResponse.json(
      { error: "رمز التحقق مفقود." },
      { status: 400 }
    );
  }

  try {
    const decoded = await admin.auth.verifyIdToken(idToken, true);
    const uid = decoded.uid;
    const email = (decoded.email ?? "").trim().toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    const nowIso = new Date().toISOString();

    const userRef = admin.db.collection(COLLECTIONS.USERS).doc(uid);
    const lockRef = admin.db
      .collection(COLLECTIONS.SETTINGS)
      .doc("super_admin_lock");

    const matchesBootstrap = isEligibleBootstrapIdentity({
      uid,
      email,
      emailVerified,
    });

    const existingSnap = await userRef.get();
    let profile: UserProfile;
    let bootstrappedNow = false;

    if (existingSnap.exists) {
      const existing = existingSnap.data() as UserProfile;
      const updatedFields: Partial<UserProfile> = {
        emailVerified,
        photoURL: existing.photoURL ?? decoded.picture ?? null,
        updatedAt: nowIso,
      };
      await userRef.update(updatedFields);

      const synced = await ensureSuperAdminBootstrap({
        auth: admin.auth,
        db: admin.db,
        identity: {
          uid,
          email,
          emailVerified,
          customClaimsRole: decoded.role,
        },
        existingProfile: { ...existing, ...updatedFields },
      });
      profile = synced.profile;
    } else {
      const requestedSafeRole: UserRole = isRegisterableRole(body.requestedRole)
        ? body.requestedRole
        : "customer";

      const cleanName =
        (body.displayName ?? decoded.name ?? email.split("@")[0] ?? "مستخدم مُلك")
          .trim()
          .slice(0, 80);
      const cleanPhone = (body.phone ?? "").trim().slice(0, 30);

      if (requestedSafeRole === "office" && !matchesBootstrap) {
        const officeName = (body.officeDetails?.name ?? "").trim();
        if (officeName.length < 2) {
          return NextResponse.json(
            { error: "يرجى إدخال اسم المكتب العقاري لإكمال تسجيل حساب المكتب." },
            { status: 400 }
          );
        }

        const officeId = admin.db.collection(COLLECTIONS.OFFICES).doc().id;
        const officeRef = admin.db.collection(COLLECTIONS.OFFICES).doc(officeId);
        const officeRecord: RealEstateOffice = {
          id: officeId,
          ownerUid: uid,
          name: officeName.slice(0, 100),
          slug: slugifyOfficeName(officeName, uid),
          licenseNumber: (body.officeDetails?.licenseNumber ?? "").trim().slice(0, 50),
          district: (body.officeDetails?.district ?? "حي الحسين").trim().slice(0, 60),
          address: (body.officeDetails?.address ?? "").trim().slice(0, 160),
          phone: (body.officeDetails?.phone ?? cleanPhone).trim().slice(0, 30),
          whatsapp: (body.officeDetails?.whatsapp ?? cleanPhone).trim().slice(0, 30),
          bio: (body.officeDetails?.bio ?? "").trim().slice(0, 600),
          logoUrl: null,
          coverUrl: null,
          status: "pending_approval",
          verifiedByAdmin: false,
          commissionAgreement: null,
          stats: {
            activeListings: 0,
            completedDeals: 0,
          },
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        profile = {
          uid,
          email,
          emailVerified,
          displayName: cleanName,
          phone: cleanPhone,
          photoURL: decoded.picture ?? null,
          role: "office",
          accountStatus: "pending_approval",
          officeId,
          fcmTokens: [],
          notificationPrefs: {
            inApp: true,
            pushEnabled: true,
            mutedEvents: [],
          },
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        await admin.db.runTransaction(async (tx) => {
          tx.set(userRef, profile);
          tx.set(officeRef, officeRecord);
        });
      } else {
        profile = await admin.db.runTransaction(async (tx) => {
          let initialRole: UserRole = requestedSafeRole;

          if (matchesBootstrap) {
            const [lockSnap, superAdminSnap] = await Promise.all([
              tx.get(lockRef),
              tx.get(
                admin.db
                  .collection(COLLECTIONS.USERS)
                  .where("role", "==", "super_admin")
                  .limit(1)
              ),
            ]);
            if (!lockSnap.exists && superAdminSnap.empty) {
              initialRole = "super_admin";
              bootstrappedNow = true;
              tx.set(lockRef, {
                claimedByUid: uid,
                claimedAt: nowIso,
              });
            }
          }

          const newProfile: UserProfile = {
            uid,
            email,
            emailVerified,
            displayName: cleanName,
            phone: cleanPhone,
            photoURL: decoded.picture ?? null,
            role: initialRole,
            accountStatus: "active",
            officeId: null,
            fcmTokens: [],
            notificationPrefs: {
              inApp: true,
              pushEnabled: true,
              mutedEvents: [],
            },
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          tx.set(userRef, newProfile);
          return newProfile;
        });

        if (bootstrappedNow) {
          try {
            const userRecord = await admin.auth.getUser(uid);
            await admin.auth.setCustomUserClaims(uid, {
              ...(userRecord.customClaims ?? {}),
              role: "super_admin",
            });
          } catch {
            // Non-fatal if custom claims update fails temporarily
          }
          await writeAuditLog({
            actorUid: uid,
            actorRole: "super_admin",
            action: "bootstrap_super_admin",
            targetCollection: COLLECTIONS.USERS,
            targetId: uid,
            summary: "إنشاء حساب المدير العام الوحيد للمنصة مع قفل ذري.",
          });
        }
      }
    }

    const sessionCookie = await admin.auth.createSessionCookie(idToken, {
      expiresIn: SESSION_DURATION_MS,
    });

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(SESSION_DURATION_MS / 1000),
    });

    return NextResponse.json({
      ok: true,
      profile,
    });
  } catch {
    return NextResponse.json(
      { error: "تعذر التحقق من جلسة المستخدم أو انتهت صلاحية الرمز." },
      { status: 401 }
    );
  }
}

export async function DELETE() {
  const admin = getAdminServices();
  const currentUser = await getServerSessionUser();

  if (admin && currentUser) {
    try {
      await admin.auth.revokeRefreshTokens(currentUser.uid);
    } catch {
      // Ignore revoke error if user already removed
    }
  }

  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);

  return NextResponse.json({ ok: true });
}
