import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { UserProfile, UserRole } from "@/types/domain";

export interface BootstrapIdentityInput {
  uid: string;
  email: string;
  emailVerified: boolean;
  customClaimsRole?: unknown;
}

export function isEligibleBootstrapIdentity(
  identity: Pick<BootstrapIdentityInput, "uid" | "email" | "emailVerified">
): boolean {
  const bootstrapUid = (process.env.BOOTSTRAP_SUPER_ADMIN_UID ?? "").trim();
  const bootstrapEmail = (process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL ?? "")
    .trim()
    .toLowerCase();
  const email = identity.email.trim().toLowerCase();

  if (!identity.emailVerified) return false;

  if (bootstrapUid) {
    return (
      identity.uid === bootstrapUid &&
      (!bootstrapEmail || email === bootstrapEmail)
    );
  }

  return Boolean(bootstrapEmail) && email === bootstrapEmail;
}

async function syncSuperAdminCustomClaims(
  auth: Auth,
  uid: string,
  currentClaimsRole: unknown
): Promise<boolean> {
  if (currentClaimsRole === "super_admin") return false;
  try {
    const userRecord = await auth.getUser(uid);
    const existingClaims = userRecord.customClaims ?? {};
    if (existingClaims.role === "super_admin") return false;
    await auth.setCustomUserClaims(uid, {
      ...existingClaims,
      role: "super_admin",
    });
    return true;
  } catch {
    return false;
  }
}

export async function ensureSuperAdminBootstrap(params: {
  auth: Auth;
  db: Firestore;
  identity: BootstrapIdentityInput;
  existingProfile: UserProfile;
}): Promise<{
  profile: UserProfile;
  promoted: boolean;
  claimsUpdated: boolean;
}> {
  const { auth, db, identity, existingProfile } = params;
  const nowIso = new Date().toISOString();
  const userRef = db.collection(COLLECTIONS.USERS).doc(identity.uid);
  const lockRef = db.collection(COLLECTIONS.SETTINGS).doc("super_admin_lock");

  if (existingProfile.role === "super_admin") {
    const claimsUpdated = await syncSuperAdminCustomClaims(
      auth,
      identity.uid,
      identity.customClaimsRole
    );
    return { profile: existingProfile, promoted: false, claimsUpdated };
  }

  if (!isEligibleBootstrapIdentity(identity)) {
    return { profile: existingProfile, promoted: false, claimsUpdated: false };
  }

  let promoted = false;
  const updatedProfile = await db.runTransaction(async (tx) => {
    const [txUserSnap, lockSnap, superAdminSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(lockRef),
      tx.get(
        db
          .collection(COLLECTIONS.USERS)
          .where("role", "==", "super_admin")
          .limit(1)
      ),
    ]);

    const current = (txUserSnap.data() ?? existingProfile) as UserProfile;
    let nextRole: UserRole = current.role;
    let nextStatus = current.accountStatus;

    const lockOwner = lockSnap.exists
      ? String(lockSnap.data()?.claimedByUid ?? "")
      : null;

    const canClaim =
      (!lockSnap.exists && superAdminSnap.empty) ||
      (lockOwner === identity.uid &&
        (superAdminSnap.empty ||
          superAdminSnap.docs.every((doc) => doc.id === identity.uid)));

    if (canClaim) {
      nextRole = "super_admin";
      nextStatus = "active";
      promoted = true;
      if (!lockSnap.exists) {
        tx.set(lockRef, {
          claimedByUid: identity.uid,
          claimedAt: nowIso,
        });
      }
    }

    if (promoted) {
      const patch: Partial<UserProfile> = {
        emailVerified: identity.emailVerified,
        role: nextRole,
        accountStatus: nextStatus,
        updatedAt: nowIso,
      };
      tx.update(userRef, patch);
      return { ...current, ...patch };
    }

    return current;
  });

  let claimsUpdated = false;
  if (promoted || updatedProfile.role === "super_admin") {
    claimsUpdated = await syncSuperAdminCustomClaims(
      auth,
      identity.uid,
      identity.customClaimsRole
    );
  }

  if (promoted) {
    await db.collection(COLLECTIONS.AUDIT_LOGS).add({
      actorUid: identity.uid,
      actorRole: "super_admin",
      action: "bootstrap_super_admin",
      targetCollection: COLLECTIONS.USERS,
      targetId: identity.uid,
      summary: "ترقية حساب مالك المنصة الموثق إلى المدير العام مع قفل ذري وCustom Claims.",
      metadata: { claimsUpdated },
      createdAt: nowIso,
    });
  }

  return { profile: updatedProfile, promoted, claimsUpdated };
}
