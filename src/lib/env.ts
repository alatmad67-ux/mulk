import type { IntegrationReadiness } from "@/types/domain";

export const publicEnv = {
  appUrl: (process.env.NEXT_PUBLIC_APP_URL ?? "").trim(),
  firebaseApiKey: (process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "").trim(),
  firebaseAuthDomain: (
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? ""
  ).trim(),
  firebaseProjectId: (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "").trim(),
  firebaseStorageBucket: (
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? ""
  ).trim(),
  firebaseMessagingSenderId: (
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? ""
  ).trim(),
  firebaseAppId: (process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "").trim(),
  firebaseVapidKey: (process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ?? "").trim(),
  cloudinaryCloudName: (
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? ""
  ).trim(),
} as const;

function hasEnv(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    publicEnv.firebaseApiKey &&
      publicEnv.firebaseAuthDomain &&
      publicEnv.firebaseProjectId &&
      publicEnv.firebaseAppId
  );
}

export function isFcmClientConfigured(): boolean {
  return Boolean(
    isFirebaseClientConfigured() &&
      publicEnv.firebaseMessagingSenderId &&
      publicEnv.firebaseVapidKey
  );
}

export function isFirebaseAdminConfigured(): boolean {
  if (typeof window !== "undefined") return false;
  if (hasEnv("FIREBASE_SERVICE_ACCOUNT_JSON")) return true;
  const hasProjectId =
    hasEnv("FIREBASE_ADMIN_PROJECT_ID") || Boolean(publicEnv.firebaseProjectId);
  return Boolean(
    hasProjectId &&
      hasEnv("FIREBASE_ADMIN_CLIENT_EMAIL") &&
      hasEnv("FIREBASE_ADMIN_PRIVATE_KEY")
  );
}

export function isCloudinaryConfigured(): boolean {
  if (typeof window !== "undefined") {
    return Boolean(publicEnv.cloudinaryCloudName);
  }
  return Boolean(
    (hasEnv("CLOUDINARY_CLOUD_NAME") || publicEnv.cloudinaryCloudName) &&
      hasEnv("CLOUDINARY_API_KEY") &&
      hasEnv("CLOUDINARY_API_SECRET")
  );
}

export function getServerIntegrationReadiness(): IntegrationReadiness {
  return {
    firebaseClient: isFirebaseClientConfigured(),
    firebaseAdmin: isFirebaseAdminConfigured(),
    fcm: isFcmClientConfigured(),
    cloudinary: isCloudinaryConfigured(),
  };
}

export interface EnvDiagnostics {
  firebaseClient: {
    ready: boolean;
    missingEnvVars: string[];
    optionalMissingEnvVars: string[];
  };
  firebaseAdmin: {
    ready: boolean;
    usingServiceAccountJson: boolean;
    missingEnvVars: string[];
  };
  fcm: {
    ready: boolean;
    missingEnvVars: string[];
  };
  cloudinary: {
    ready: boolean;
    missingEnvVars: string[];
  };
  superAdminBootstrap: {
    ready: boolean;
    missingEnvVars: string[];
    recommendedMissingEnvVars: string[];
  };
}

export function getEnvDiagnostics(): EnvDiagnostics {
  const clientMissing: string[] = [];
  if (!publicEnv.firebaseApiKey)
    clientMissing.push("NEXT_PUBLIC_FIREBASE_API_KEY");
  if (!publicEnv.firebaseAuthDomain)
    clientMissing.push("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN");
  if (!publicEnv.firebaseProjectId)
    clientMissing.push("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  if (!publicEnv.firebaseAppId)
    clientMissing.push("NEXT_PUBLIC_FIREBASE_APP_ID");

  const clientOptionalMissing: string[] = [];
  if (!publicEnv.firebaseStorageBucket)
    clientOptionalMissing.push("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET");
  if (!publicEnv.firebaseMessagingSenderId)
    clientOptionalMissing.push("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID");

  const usingJson = hasEnv("FIREBASE_SERVICE_ACCOUNT_JSON");
  const adminMissing: string[] = [];
  if (!usingJson) {
    if (!hasEnv("FIREBASE_ADMIN_PROJECT_ID") && !publicEnv.firebaseProjectId) {
      adminMissing.push("FIREBASE_ADMIN_PROJECT_ID");
    }
    if (!hasEnv("FIREBASE_ADMIN_CLIENT_EMAIL")) {
      adminMissing.push("FIREBASE_ADMIN_CLIENT_EMAIL");
    }
    if (!hasEnv("FIREBASE_ADMIN_PRIVATE_KEY")) {
      adminMissing.push("FIREBASE_ADMIN_PRIVATE_KEY");
    }
  }

  const fcmMissing = [...clientMissing];
  if (!publicEnv.firebaseMessagingSenderId) {
    fcmMissing.push("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID");
  }
  if (!publicEnv.firebaseVapidKey) {
    fcmMissing.push("NEXT_PUBLIC_FIREBASE_VAPID_KEY");
  }

  const cloudinaryMissing: string[] = [];
  if (!hasEnv("CLOUDINARY_CLOUD_NAME") && !publicEnv.cloudinaryCloudName) {
    cloudinaryMissing.push("CLOUDINARY_CLOUD_NAME");
  }
  if (!hasEnv("CLOUDINARY_API_KEY")) {
    cloudinaryMissing.push("CLOUDINARY_API_KEY");
  }
  if (!hasEnv("CLOUDINARY_API_SECRET")) {
    cloudinaryMissing.push("CLOUDINARY_API_SECRET");
  }

  const bootstrapMissing: string[] = [];
  const bootstrapRecommendedMissing: string[] = [];
  if (!hasEnv("BOOTSTRAP_SUPER_ADMIN_EMAIL") && !hasEnv("BOOTSTRAP_SUPER_ADMIN_UID")) {
    bootstrapMissing.push("BOOTSTRAP_SUPER_ADMIN_EMAIL");
  }
  if (!hasEnv("BOOTSTRAP_SUPER_ADMIN_UID")) {
    bootstrapRecommendedMissing.push("BOOTSTRAP_SUPER_ADMIN_UID");
  }

  return {
    firebaseClient: {
      ready: clientMissing.length === 0,
      missingEnvVars: clientMissing,
      optionalMissingEnvVars: clientOptionalMissing,
    },
    firebaseAdmin: {
      ready: isFirebaseAdminConfigured(),
      usingServiceAccountJson: usingJson,
      missingEnvVars: adminMissing,
    },
    fcm: {
      ready: isFcmClientConfigured(),
      missingEnvVars: fcmMissing,
    },
    cloudinary: {
      ready: cloudinaryMissing.length === 0,
      missingEnvVars: cloudinaryMissing,
    },
    superAdminBootstrap: {
      ready: bootstrapMissing.length === 0,
      missingEnvVars: bootstrapMissing,
      recommendedMissingEnvVars: bootstrapRecommendedMissing,
    },
  };
}
