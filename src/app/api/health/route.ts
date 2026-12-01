import { NextResponse } from "next/server";
import { connection } from "next/server";
import {
  getEnvDiagnostics,
  getServerIntegrationReadiness,
  publicEnv,
} from "@/lib/env";
import { COLLECTIONS } from "@/lib/firebase/collections";

function extractSafeErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = String((err as { code?: unknown }).code ?? "").trim();
    if (code) return code.slice(0, 64);
  }
  if (err instanceof Error && err.name) {
    return err.name.slice(0, 64);
  }
  return "connection_failed";
}

export async function GET() {
  try {
    await connection();
    const integrations = getServerIntegrationReadiness();
    const envDiagnostics = getEnvDiagnostics();

    let adminInitialized = false;
    let adminError: string | undefined;
    let firestoreConnected = false;
    let firestoreError: string | undefined;
    let authConnected = false;
    let authError: string | undefined;
    let adminProjectId: string | null = null;

    if (envDiagnostics.firebaseAdmin.ready) {
      try {
        const adminModule = await import("@/lib/firebase/admin");
        adminProjectId = adminModule.getFirebaseAdminProjectId();
        const adminServices = adminModule.getAdminServices();

        if (adminServices) {
          adminInitialized = true;

          const [firestoreResult, authResult] = await Promise.allSettled([
            adminServices.db.collection(COLLECTIONS.SETTINGS).limit(1).get(),
            adminServices.auth.listUsers(1),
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
        } else {
          adminError = "invalid_credentials_or_json";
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
          superAdminBootstrap: envDiagnostics.superAdminBootstrap,
        },
        timestamp: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        service: "mulk-karbala",
        status: "diagnostic_error",
        error: extractSafeErrorCode(err),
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
