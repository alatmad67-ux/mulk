import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getMessaging, type Messaging } from "firebase-admin/messaging";
import { isFirebaseAdminConfigured, publicEnv } from "@/lib/env";

function normalizePrivateKey(raw?: string): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1);
  }
  return cleaned
    .replace(/\\\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();
}

function resolveServiceAccount(): ServiceAccount | null {
  const jsonRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as ServiceAccount & {
        private_key?: string;
        client_email?: string;
        project_id?: string;
      };
      const projectId = (parsed.projectId ?? parsed.project_id ?? "").trim();
      const clientEmail = (
        parsed.clientEmail ??
        parsed.client_email ??
        ""
      ).trim();
      const privateKey = normalizePrivateKey(
        parsed.privateKey ?? parsed.private_key
      );
      if (!projectId || !clientEmail || !privateKey) {
        return null;
      }
      return {
        projectId,
        clientEmail,
        privateKey,
      };
    } catch {
      return null;
    }
  }

  const projectId = (
    process.env.FIREBASE_ADMIN_PROJECT_ID ||
    publicEnv.firebaseProjectId ||
    ""
  ).trim();
  const clientEmail = (process.env.FIREBASE_ADMIN_CLIENT_EMAIL ?? "").trim();
  const privateKey = normalizePrivateKey(process.env.FIREBASE_ADMIN_PRIVATE_KEY);

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  return {
    projectId,
    clientEmail,
    privateKey,
  };
}

export function getFirebaseAdminProjectId(): string | null {
  const sa = resolveServiceAccount();
  return sa?.projectId ?? null;
}

export function getFirebaseAdminApp(): App | null {
  if (typeof window !== "undefined") {
    throw new Error("Firebase Admin SDK must never be imported in the browser.");
  }
  if (!isFirebaseAdminConfigured()) return null;
  if (getApps().length > 0) return getApp();

  const serviceAccount = resolveServiceAccount();
  if (!serviceAccount) return null;

  return initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.projectId,
  });
}

let lastAdminInitError: string | null = null;

export function getLastAdminInitError(): string | null {
  return lastAdminInitError;
}

export function getAdminServices(): {
  app: App;
  auth: Auth;
  db: Firestore;
  messaging: Messaging;
} | null {
  try {
    lastAdminInitError = null;
    const app = getFirebaseAdminApp();
    if (!app) {
      lastAdminInitError = "service_account_incomplete_or_invalid_json";
      return null;
    }
    return {
      app,
      auth: getAuth(app),
      db: getFirestore(app),
      messaging: getMessaging(app),
    };
  } catch (err) {
    lastAdminInitError =
      err instanceof Error ? err.message.slice(0, 140) : "admin_init_failed";
    return null;
  }
}
