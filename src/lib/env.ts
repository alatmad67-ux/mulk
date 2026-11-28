import type { IntegrationReadiness } from "@/types/domain";

export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "",
  firebaseApiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  firebaseAuthDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  firebaseProjectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  firebaseStorageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  firebaseMessagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  firebaseAppId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  firebaseVapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ?? "",
  cloudinaryCloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "",
} as const;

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
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return true;
  return Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY
  );
}

export function isCloudinaryConfigured(): boolean {
  if (typeof window !== "undefined") {
    return Boolean(publicEnv.cloudinaryCloudName);
  }
  return Boolean(
    (process.env.CLOUDINARY_CLOUD_NAME || publicEnv.cloudinaryCloudName) &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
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
