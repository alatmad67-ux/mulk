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
import { dispatchNotification } from "@/lib/notifications/service";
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
    responsibleName?: string;
    licenseNumber?: string;
    governorate?: string;
    district?: string;
    address?: string;
    phone?: string;
    whatsapp?: string;
    bio?: string;
    logoUrl?: string | null;
    coverUrl?: string | null;
    lat?: number | null;
    lng?: number | null;
    establishedYear?: number | null;
  };
}

function isSafeCloudinaryUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith("https://res.cloudinary.com/")) return null;
  return trimmed.slice(0, 500);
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
      // New Firebase Auth user (Google or Email): NEVER silently assign customer without explicit onboarding choice
      if (!matchesBootstrap && !isRegisterableRole(body.requestedRole)) {
        return NextResponse.json({
          ok: true,
          needsOnboarding: true,
          profile: null,
          prefill: {
            uid,
            email,
            displayName: (decoded.name ?? "").trim().slice(0, 80),
            photoURL: decoded.picture ?? null,
          },
        });
      }

      const requestedSafeRole: UserRole = isRegisterableRole(body.requestedRole)
        ? body.requestedRole
        : "customer";

      const cleanName =
        (body.displayName ?? decoded.name ?? email.split("@")[0] ?? "مستخدم مُلك")
          .trim()
          .slice(0, 80);
      const cleanPhone = (body.phone ?? "").trim().slice(0, 30);

      if (!matchesBootstrap && cleanName.length < 2) {
        return NextResponse.json(
          { error: "يرجى إدخال الاسم الكامل لإكمال التسجيل." },
          { status: 400 }
        );
      }

      if (
        !matchesBootstrap &&
        (requestedSafeRole === "owner" || requestedSafeRole === "office") &&
        cleanPhone.length < 7 &&
        (body.officeDetails?.phone ?? "").trim().length < 7
      ) {
        return NextResponse.json(
          { error: "يرجى إدخال رقم هاتف صحيح للتواصل." },
          { status: 400 }
        );
      }

      if (requestedSafeRole === "office" && !matchesBootstrap) {
        const officeName = (body.officeDetails?.name ?? "").trim();
        if (officeName.length < 2) {
          return NextResponse.json(
            { error: "يرجى إدخال اسم المكتب العقاري لإكمال تسجيل حساب المكتب." },
            { status: 400 }
          );
        }

        const officePhone = (body.officeDetails?.phone ?? cleanPhone).trim().slice(0, 30);
        const officeId = admin.db.collection(COLLECTIONS.OFFICES).doc().id;
        const officeRef = admin.db.collection(COLLECTIONS.OFFICES).doc(officeId);

        const latRaw = Number(body.officeDetails?.lat);
        const lngRaw = Number(body.officeDetails?.lng);
        const hasValidCoords =
          Number.isFinite(latRaw) &&
          Number.isFinite(lngRaw) &&
          latRaw !== 0 &&
          lngRaw !== 0;

        const yearRaw = Number(body.officeDetails?.establishedYear);
        const establishedYear =
          Number.isFinite(yearRaw) && yearRaw >= 1950 && yearRaw <= new Date().getFullYear()
            ? Math.round(yearRaw)
            : null;

        const officeRecord: RealEstateOffice = {
          id: officeId,
          ownerUid: uid,
          name: officeName.slice(0, 100),
          responsibleName: (
            body.officeDetails?.responsibleName ?? cleanName
          )
            .trim()
            .slice(0, 80),
          email,
          slug: slugifyOfficeName(officeName, uid),
          previousSlugs: [],
          licenseNumber: (body.officeDetails?.licenseNumber ?? "").trim().slice(0, 50),
          governorate: (body.officeDetails?.governorate ?? "كربلاء المقدسة")
            .trim()
            .slice(0, 60),
          district: (body.officeDetails?.district ?? "حي الحسين").trim().slice(0, 60),
          address: (body.officeDetails?.address ?? "").trim().slice(0, 160),
          location: hasValidCoords ? { lat: latRaw, lng: lngRaw } : null,
          phone: officePhone,
          whatsapp: (body.officeDetails?.whatsapp ?? officePhone).trim().slice(0, 30),
          bio: (body.officeDetails?.bio ?? "").trim().slice(0, 600),
          services: [],
          establishedYear,
          logoUrl: isSafeCloudinaryUrl(body.officeDetails?.logoUrl),
          coverUrl: isSafeCloudinaryUrl(body.officeDetails?.coverUrl),
          status: "pending_approval",
          verifiedByAdmin: false,
          rejectionReason: null,
          reviewedByAdminUid: null,
          reviewedAt: null,
          reviewsCount: 0,
          ratingAverage: null,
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
          phone: cleanPhone || officePhone,
          photoURL: decoded.picture ?? null,
          role: "office",
          accountStatus: "pending_approval",
          officeId,
          onboardingCompleted: true,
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

        try {
          const userRecord = await admin.auth.getUser(uid);
          await admin.auth.setCustomUserClaims(uid, {
            ...(userRecord.customClaims ?? {}),
            role: "office",
            officeStatus: "pending_approval",
            officeId,
          });
        } catch {
          // Non-fatal custom claim sync
        }

        // Notify Super Admin of new office application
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
              title: "طلب تسجيل مكتب عقاري جديد",
              body: `تقدّم مكتب «${officeRecord.name}» بطلب اعتماد جديد ويحتاج لمراجعتك.`,
              link: "/dashboard/admin",
              dedupeKey: `new_office:${officeId}`,
            });
          }
        } catch {
          // Non-fatal notification
        }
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
            onboardingCompleted: true,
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

        try {
          const userRecord = await admin.auth.getUser(uid);
          await admin.auth.setCustomUserClaims(uid, {
            ...(userRecord.customClaims ?? {}),
            role: profile.role,
          });
        } catch {
          // Non-fatal if custom claims update fails temporarily
        }

        if (bootstrappedNow) {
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
      needsOnboarding: false,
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
