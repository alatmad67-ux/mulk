import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { ensureSuperAdminBootstrap } from "@/lib/auth/bootstrap";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { UserProfile, UserRole } from "@/types/domain";

export const SESSION_COOKIE_NAME = "__session";
export const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 5; // 5 days

export interface AuthenticatedServerUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  profile: UserProfile;
}

export async function getServerSessionUser(): Promise<AuthenticatedServerUser | null> {
  await connection();
  const admin = getAdminServices();
  if (!admin) return null;

  try {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;

    let decoded: {
      uid: string;
      email?: string;
      email_verified?: boolean;
      role?: unknown;
    } | null = null;

    if (bearerToken) {
      decoded = await admin.auth.verifyIdToken(bearerToken, true);
    } else {
      const cookieStore = await cookies();
      const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      if (!sessionCookie) return null;
      decoded = await admin.auth.verifySessionCookie(sessionCookie, true);
    }

    if (!decoded?.uid) return null;

    const userSnap = await admin.db
      .collection(COLLECTIONS.USERS)
      .doc(decoded.uid)
      .get();

    if (!userSnap.exists) return null;
    const rawProfile = userSnap.data() as UserProfile;

    const email = (decoded.email ?? rawProfile.email ?? "").trim().toLowerCase();
    const emailVerified = Boolean(
      decoded.email_verified ?? rawProfile.emailVerified
    );

    const { profile } = await ensureSuperAdminBootstrap({
      auth: admin.auth,
      db: admin.db,
      identity: {
        uid: decoded.uid,
        email,
        emailVerified,
        customClaimsRole: decoded.role,
      },
      existingProfile: rawProfile,
    });

    return {
      uid: decoded.uid,
      email: decoded.email ?? profile.email,
      emailVerified,
      profile,
    };
  } catch {
    return null;
  }
}

export async function requireServerUser(): Promise<
  | { ok: true; user: AuthenticatedServerUser }
  | { ok: false; status: number; error: string }
> {
  const admin = getAdminServices();
  if (!admin) {
    return {
      ok: false,
      status: 503,
      error: "إعدادات خادم Firebase Admin غير مكتملة على الخادم.",
    };
  }

  const user = await getServerSessionUser();
  if (!user) {
    return {
      ok: false,
      status: 401,
      error: "يرجى تسجيل الدخول للمتابعة.",
    };
  }

  if (user.profile.accountStatus === "suspended") {
    return {
      ok: false,
      status: 403,
      error: "تم إيقاف هذا الحساب من قبل إدارة المنصة.",
    };
  }

  return { ok: true, user };
}

export async function requireSuperAdmin(): Promise<
  | { ok: true; user: AuthenticatedServerUser }
  | { ok: false; status: number; error: string }
> {
  const authResult = await requireServerUser();
  if (!authResult.ok) return authResult;

  if (
    authResult.user.profile.role !== "super_admin" ||
    authResult.user.profile.accountStatus !== "active"
  ) {
    return {
      ok: false,
      status: 403,
      error: "هذه العملية مخصصة للمدير العام فقط.",
    };
  }

  return authResult;
}

export async function writeAuditLog(params: {
  actorUid: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  const admin = getAdminServices();
  if (!admin) return;

  await admin.db.collection(COLLECTIONS.AUDIT_LOGS).add({
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    action: params.action,
    targetCollection: params.targetCollection,
    targetId: params.targetId,
    summary: params.summary,
    metadata: params.metadata ?? {},
    createdAt: new Date().toISOString(),
  });
}
