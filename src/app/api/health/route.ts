import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getServerSessionUser } from "@/lib/auth/server";
import {
  getEnvDiagnostics,
  getServerIntegrationReadiness,
  publicEnv,
} from "@/lib/env";
import { COLLECTIONS } from "@/lib/firebase/collections";

function sanitizeErrorMessage(msg: string): string {
  return msg
    .replace(/-----BEGIN[\s\S]*?-----END[^\n]*/g, "[REDACTED_KEY]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/[A-Za-z0-9_-]{24,}/g, "[REDACTED]")
    .slice(0, 140);
}

function extractSafeErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = String((err as { code?: unknown }).code ?? "").trim();
    if (code) return code.slice(0, 64);
  }
  if (err instanceof Error) {
    const msg = sanitizeErrorMessage(err.message || err.name);
    return msg || "error";
  }
  return "connection_failed";
}

export async function GET() {
  try {
    await connection();
    const sessionUser = await getServerSessionUser();
    const isSuperAdmin = sessionUser?.profile.role === "super_admin";

    if (!isSuperAdmin) {
      return NextResponse.json(
        {
          ok: true,
          service: "mulk-karbala",
          status: "operational",
          timestamp: new Date().toISOString(),
        },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    const integrations = getServerIntegrationReadiness();
    const envDiagnostics = getEnvDiagnostics();

    let adminInitialized = false;
    let adminError: string | undefined;
    let firestoreConnected = false;
    let firestoreError: string | undefined;
    let authConnected = false;
    let authError: string | undefined;
    let adminProjectId: string | null = null;
    let superAdminExists: boolean | null = null;
    let superAdminLockClaimed: boolean | null = null;

    if (envDiagnostics.firebaseAdmin.ready) {
      try {
        const adminModule = await import("@/lib/firebase/admin");
        adminProjectId = adminModule.getFirebaseAdminProjectId();
        const adminServices = adminModule.getAdminServices();

        if (adminServices) {
          adminInitialized = true;

          const [firestoreResult, authResult, superAdminResult, lockResult] =
            await Promise.allSettled([
              adminServices.db.collection(COLLECTIONS.SETTINGS).limit(1).get(),
              adminServices.auth.listUsers(1),
              adminServices.db
                .collection(COLLECTIONS.USERS)
                .where("role", "==", "super_admin")
                .limit(1)
                .get(),
              adminServices.db
                .collection(COLLECTIONS.SETTINGS)
                .doc("super_admin_lock")
                .get(),
            ]);

          if (firestoreResult.status === "fulfilled") {
            firestoreConnected = true;
          } else {
            firestoreError = extractSafeErrorCode(firestoreResult.reason);
          }

          if (authResult.status === "fulfilled") {
            authConnected = true;
          } else {
            authError = extractSafeErrorCode(authResult.reason);
          }

          if (superAdminResult.status === "fulfilled") {
            superAdminExists = !superAdminResult.value.empty;
          }
          if (lockResult.status === "fulfilled") {
            superAdminLockClaimed = lockResult.value.exists;
          }
        } else {
          const rawErr = adminModule.getLastAdminInitError();
          adminError = rawErr
            ? sanitizeErrorMessage(rawErr)
            : "invalid_credentials_or_json";
        }
      } catch (err) {
        adminError = extractSafeErrorCode(err);
      }
    }

    const projectMatch =
      adminProjectId && publicEnv.firebaseProjectId
        ? adminProjectId === publicEnv.firebaseProjectId
        : null;

    return NextResponse.json(
      {
        service: "mulk-karbala",
        phase: 1,
        environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
        integrations,
        diagnostics: {
          firebaseClient: envDiagnostics.firebaseClient,
          firebaseAdmin: {
            ...envDiagnostics.firebaseAdmin,
            initialized: adminInitialized,
            ...(adminError ? { error: adminError } : {}),
          },
          firestore: {
            ready: adminInitialized && firestoreConnected,
            connected: firestoreConnected,
            ...(firestoreError ? { error: firestoreError } : {}),
          },
          firebaseAuth: {
            ready: envDiagnostics.firebaseClient.ready && authConnected,
            clientReady: envDiagnostics.firebaseClient.ready,
            adminConnected: authConnected,
            projectMatch,
            ...(authError ? { error: authError } : {}),
          },
          cloudinary: envDiagnostics.cloudinary,
          fcm: envDiagnostics.fcm,
          superAdminBootstrap: {
            ...envDiagnostics.superAdminBootstrap,
            superAdminExists,
            lockClaimed: superAdminLockClaimed,
          },
        },
        timestamp: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        service: "mulk-karbala",
        status: "diagnostic_error",
        timestamp: new Date().toISOString(),
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
