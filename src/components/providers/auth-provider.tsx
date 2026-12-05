"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { getToken } from "firebase/messaging";
import { isFcmClientConfigured, isFirebaseClientConfigured, publicEnv } from "@/lib/env";
import { toSafeArabicError } from "@/lib/errors";
import {
  createGoogleAuthProvider,
  getFirebaseAuth,
  getFirebaseMessagingClient,
} from "@/lib/firebase/client";
import type { UserProfile, UserRole } from "@/types/domain";

export interface OfficeRegistrationInput {
  name: string;
  responsibleName?: string;
  licenseNumber?: string;
  governorate?: string;
  district: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  bio?: string;
  logoUrl?: string | null;
  coverUrl?: string | null;
  lat?: number | null;
  lng?: number | null;
  establishedYear?: number | null;
}

export interface OnboardingPrefill {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}

export interface RegisterWithEmailInput {
  email: string;
  password: string;
  displayName: string;
  phone: string;
  role: Exclude<UserRole, "super_admin">;
  officeDetails?: OfficeRegistrationInput;
}

export interface CompleteOnboardingInput {
  role: Exclude<UserRole, "super_admin">;
  displayName: string;
  phone: string;
  officeDetails?: OfficeRegistrationInput;
}

export interface GoogleLoginResult {
  profile: UserProfile | null;
  needsOnboarding: boolean;
}

interface AuthContextValue {
  firebaseReady: boolean;
  loading: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  needsOnboarding: boolean;
  onboardingPrefill: OnboardingPrefill | null;
  error: string | null;
  clearError: () => void;
  loginWithEmail: (email: string, password: string) => Promise<GoogleLoginResult>;
  registerWithEmail: (input: RegisterWithEmailInput) => Promise<UserProfile>;
  loginWithGoogle: (
    requestedRole?: Exclude<UserRole, "super_admin">,
    officeDetails?: OfficeRegistrationInput
  ) => Promise<GoogleLoginResult>;
  completeOnboarding: (input: CompleteOnboardingInput) => Promise<UserProfile>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function translateFirebaseError(err: unknown): string {
  return toSafeArabicError(
    err,
    "حدث خطأ أثناء المصادقة، يرجى المحاولة مجدداً."
  );
}

interface SessionSyncResponse {
  ok?: boolean;
  needsOnboarding?: boolean;
  profile?: UserProfile | null;
  prefill?: OnboardingPrefill;
  error?: string;
}

async function syncServerSession(params: {
  idToken: string;
  requestedRole?: Exclude<UserRole, "super_admin">;
  displayName?: string;
  phone?: string;
  officeDetails?: OfficeRegistrationInput;
}): Promise<SessionSyncResponse> {
  const response = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as SessionSyncResponse;
  if (!response.ok) {
    throw new Error(data.error || "تعذر مزامنة الجلسة مع الخادم.");
  }

  return data;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const firebaseReady = isFirebaseClientConfigured();
  const [loading, setLoading] = useState<boolean>(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [onboardingPrefill, setOnboardingPrefill] =
    useState<OnboardingPrefill | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const applySyncResult = useCallback(
    (res: SessionSyncResponse, currentUser: User | null): UserProfile | null => {
      if (res.needsOnboarding) {
        setProfile(null);
        setNeedsOnboarding(true);
        setOnboardingPrefill(
          res.prefill ??
            (currentUser
              ? {
                  uid: currentUser.uid,
                  email: currentUser.email ?? "",
                  displayName: currentUser.displayName ?? "",
                  photoURL: currentUser.photoURL ?? null,
                }
              : null)
        );
        return null;
      }

      const nextProfile = res.profile ?? null;
      setProfile(nextProfile);
      setNeedsOnboarding(false);
      setOnboardingPrefill(null);
      return nextProfile;
    },
    []
  );

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const auth = getFirebaseAuth();
      if (auth?.currentUser) {
        await auth.currentUser.reload();
        const idToken = await auth.currentUser.getIdToken(true);
        const synced = await syncServerSession({ idToken });
        setFirebaseUser(auth.currentUser);
        return applySyncResult(synced, auth.currentUser);
      }

      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = (await res.json()) as {
        authenticated: boolean;
        profile: UserProfile | null;
      };
      setProfile(data.profile ?? null);
      setNeedsOnboarding(false);
      return data.profile ?? null;
    } catch {
      return null;
    }
  }, [applySyncResult]);

  useEffect(() => {
    let active = true;

    async function bootstrapSessionOnly() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = (await res.json()) as {
          authenticated: boolean;
          profile: UserProfile | null;
        };
        if (active) {
          setProfile(data.profile ?? null);
          setNeedsOnboarding(false);
          setLoading(false);
        }
      } catch {
        if (active) setLoading(false);
      }
    }

    if (!firebaseReady) {
      bootstrapSessionOnly();
      return () => {
        active = false;
      };
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      bootstrapSessionOnly();
      return () => {
        active = false;
      };
    }

    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setNeedsOnboarding(false);
        setOnboardingPrefill(null);
        setLoading(false);
        return;
      }

      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = (await res.json()) as {
          authenticated: boolean;
          profile: UserProfile | null;
        };
        if (data.authenticated && data.profile?.uid === user.uid) {
          if (active) {
            setProfile(data.profile);
            setNeedsOnboarding(false);
            setOnboardingPrefill(null);
            setLoading(false);
          }
          return;
        }

        const idToken = await user.getIdToken();
        const synced = await syncServerSession({ idToken });
        if (active) {
          applySyncResult(synced, user);
        }
      } catch {
        // Keep firebaseUser while surfacing errors on explicit actions
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [firebaseReady, applySyncResult]);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<GoogleLoginResult> => {
      setError(null);
      const auth = getFirebaseAuth();
      if (!auth) {
        const msg = "خدمة تسجيل الدخول غير متاحة مؤقتاً.";
        setError(msg);
        throw new Error(msg);
      }

      try {
        const credential = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        const idToken = await credential.user.getIdToken(true);
        const synced = await syncServerSession({ idToken });
        setFirebaseUser(credential.user);
        const nextProfile = applySyncResult(synced, credential.user);
        return {
          profile: nextProfile,
          needsOnboarding: Boolean(synced.needsOnboarding),
        };
      } catch (err) {
        const msg = translateFirebaseError(err);
        setError(msg);
        throw new Error(msg);
      }
    },
    [applySyncResult]
  );

  const registerWithEmail = useCallback(
    async (input: RegisterWithEmailInput): Promise<UserProfile> => {
      setError(null);
      const auth = getFirebaseAuth();
      if (!auth) {
        const msg = "خدمة إنشاء الحساب غير متاحة مؤقتاً.";
        setError(msg);
        throw new Error(msg);
      }

      try {
        const credential = await createUserWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password
        );

        await updateProfile(credential.user, {
          displayName: input.displayName.trim(),
        });

        try {
          await sendEmailVerification(credential.user);
        } catch {
          // Non-fatal verification email throttle
        }

        const idToken = await credential.user.getIdToken(true);
        const synced = await syncServerSession({
          idToken,
          requestedRole: input.role,
          displayName: input.displayName.trim(),
          phone: input.phone.trim(),
          officeDetails: input.officeDetails,
        });

        setFirebaseUser(credential.user);
        const nextProfile = applySyncResult(synced, credential.user);
        if (!nextProfile) {
          throw new Error("يرجى استكمال اختيار نوع الحساب وبيانات الملف الشخصي.");
        }
        return nextProfile;
      } catch (err) {
        const msg = translateFirebaseError(err);
        setError(msg);
        throw new Error(msg);
      }
    },
    [applySyncResult]
  );

  const loginWithGoogle = useCallback(
    async (
      requestedRole?: Exclude<UserRole, "super_admin">,
      officeDetails?: OfficeRegistrationInput
    ): Promise<GoogleLoginResult> => {
      setError(null);
      const auth = getFirebaseAuth();
      if (!auth) {
        const msg = "خدمة تسجيل الدخول غير متاحة مؤقتاً.";
        setError(msg);
        throw new Error(msg);
      }

      try {
        const provider = createGoogleAuthProvider();
        const credential = await signInWithPopup(auth, provider);
        const idToken = await credential.user.getIdToken(true);
        const synced = await syncServerSession({
          idToken,
          requestedRole,
          displayName: credential.user.displayName ?? undefined,
          phone: officeDetails?.phone,
          officeDetails,
        });
        setFirebaseUser(credential.user);
        const nextProfile = applySyncResult(synced, credential.user);
        return {
          profile: nextProfile,
          needsOnboarding: Boolean(synced.needsOnboarding),
        };
      } catch (err) {
        const msg = translateFirebaseError(err);
        setError(msg);
        throw new Error(msg);
      }
    },
    [applySyncResult]
  );

  const completeOnboarding = useCallback(
    async (input: CompleteOnboardingInput): Promise<UserProfile> => {
      setError(null);
      const auth = getFirebaseAuth();
      if (!auth?.currentUser) {
        const msg = "يرجى تسجيل الدخول أولاً لإكمال إعداد الحساب.";
        setError(msg);
        throw new Error(msg);
      }

      try {
        if (input.displayName.trim()) {
          try {
            await updateProfile(auth.currentUser, {
              displayName: input.displayName.trim(),
            });
          } catch {
            // Non-fatal Firebase profile display name update
          }
        }

        const idToken = await auth.currentUser.getIdToken(true);
        const synced = await syncServerSession({
          idToken,
          requestedRole: input.role,
          displayName: input.displayName.trim(),
          phone: input.phone.trim(),
          officeDetails: input.officeDetails,
        });

        const nextProfile = applySyncResult(synced, auth.currentUser);
        if (!nextProfile) {
          throw new Error("تعذر حفظ بيانات الحساب، يرجى التحقق من الحقول المطلوبة.");
        }
        return nextProfile;
      } catch (err) {
        const msg = translateFirebaseError(err);
        setError(msg);
        throw new Error(msg);
      }
    },
    [applySyncResult]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    setError(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      const msg = "خدمة استعادة كلمة المرور غير متاحة مؤقتاً.";
      setError(msg);
      throw new Error(msg);
    }

    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const msg = translateFirebaseError(err);
      setError(msg);
      throw new Error(msg);
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    setError(null);
    const auth = getFirebaseAuth();
    if (!auth?.currentUser) {
      const msg = "يرجى تسجيل الدخول أولاً لإعادة إرسال رابط التحقق.";
      setError(msg);
      throw new Error(msg);
    }

    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      const msg = translateFirebaseError(err);
      setError(msg);
      throw new Error(msg);
    }
  }, []);

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    try {
      // Detach current browser FCM token safely on logout without disabling push globally
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        isFcmClientConfigured()
      ) {
        try {
          const messaging = await getFirebaseMessagingClient();
          if (messaging) {
            const registration = await navigator.serviceWorker.getRegistration("/");
            const token = await getToken(messaging, {
              vapidKey: publicEnv.firebaseVapidKey,
              serviceWorkerRegistration: registration,
            });
            if (token) {
              await fetch("/api/notifications/fcm-token", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, tokenOnly: true }),
              });
            }
          }
        } catch {
          // Non-fatal FCM cleanup
        }
      }

      await fetch("/api/auth/session", { method: "DELETE" });
    } finally {
      if (auth) {
        await signOut(auth);
      }
      setFirebaseUser(null);
      setProfile(null);
      setNeedsOnboarding(false);
      setOnboardingPrefill(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseReady,
        loading,
        firebaseUser,
        profile,
        needsOnboarding,
        onboardingPrefill,
        error,
        clearError,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        completeOnboarding,
        requestPasswordReset,
        resendVerificationEmail,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
