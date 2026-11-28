"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import {
  getMessaging,
  isSupported,
  type Messaging,
} from "firebase/messaging";
import { isFirebaseClientConfigured, publicEnv } from "@/lib/env";

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (typeof window === "undefined") return null;
  if (!isFirebaseClientConfigured()) return null;

  if (cachedApp) return cachedApp;

  if (getApps().length > 0) {
    cachedApp = getApp();
    return cachedApp;
  }

  cachedApp = initializeApp({
    apiKey: publicEnv.firebaseApiKey,
    authDomain: publicEnv.firebaseAuthDomain,
    projectId: publicEnv.firebaseProjectId,
    storageBucket: publicEnv.firebaseStorageBucket || undefined,
    messagingSenderId: publicEnv.firebaseMessagingSenderId || undefined,
    appId: publicEnv.firebaseAppId,
  });

  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
    cachedAuth.languageCode = "ar";
  }
  return cachedAuth;
}

export function getFirebaseDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedDb) {
    cachedDb = getFirestore(app);
  }
  return cachedDb;
}

export async function getFirebaseMessagingClient(): Promise<Messaging | null> {
  const app = getFirebaseApp();
  if (!app) return null;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    return getMessaging(app);
  } catch {
    return null;
  }
}

export function createGoogleAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: "select_account",
  });
  return provider;
}
