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
import { isFirebaseClientConfigured } from "@/lib/env";
import {
  createGoogleAuthProvider,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import type { UserProfile, UserRole } from "@/types/domain";

export interface OfficeRegistrationInput {
  name: string;
  licenseNumber?: string;
  district: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  bio?: string;
}

export interface RegisterWithEmailInput {
  email: string;
  password: string;
  displayName: string;
  phone: string;
  role: Exclude<UserRole, "super_admin">;
  officeDetails?: OfficeRegistrationInput;
}

interface AuthContextValue {
  firebaseReady: boolean;
  loading: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  error: string | null;
  clearError: () => void;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  registerWithEmail: (input: RegisterWithEmailInput) => Promise<UserProfile>;
  loginWithGoogle: (
    requestedRole?: Exclude<UserRole, "super_admin">,
    officeDetails?: OfficeRegistrationInput
  ) => Promise<UserProfile>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function translateFirebaseError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    case "auth/email-already-in-use":
      return "هذا البريد الإلكتروني مسجل مسبقاً في منصة مُلك.";
    case "auth/weak-password":
      return "كلمة المرور ضعيفة جداً؛ يرجى اختيار كلمة مرور من 6 أحرف على الأقل.";
    case "auth/invalid-email":
      return "صيغة البريد الإلكتروني غير صحيحة.";
    case "auth/too-many-requests":
      return "تم إجراء محاولات كثيرة متتالية. يرجى الانتظار قليلاً والمحاولة مجدداً.";
    case "auth/popup-closed-by-user":
      return "تم إغلاق نافذة تسجيل الدخول عبر Google قبل إتمام العملية.";
    case "auth/popup-blocked":
      return "تم حظر نافذة تسجيل الدخول المنبثقة من المتصفح. يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.";
    case "auth/unauthorized-domain":
      return "نطاق الموقع غير مضاف ضمن النطاقات المصرح بها في إعدادات Firebase Auth (Authorized Domains).";
    case "auth/network-request-failed":
      return "تعذر الاتصال بخدمة المصادقة. تحقق من اتصال الإنترنت.";
    default:
      return err instanceof Error && err.message
        ? err.message
        : "حدث خطأ غير متوقع أثناء المصادقة.";
  }
}

async function syncServerSession(params: {
  idToken: string;
  requestedRole?: Exclude<UserRole, "super_admin">;
  displayName?: string;
  phone?: string;
  officeDetails?: OfficeRegistrationInput;
}): Promise<UserProfile> {
  const response = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as {
    ok?: boolean;
    profile?: UserProfile;
    error?: string;
  };

  if (!response.ok || !data.profile) {
    throw new Error(data.error || "تعذر مزامنة الجلسة مع الخادم.");
  }

  return data.profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const firebaseReady = isFirebaseClientConfigured();
  const [loading, setLoading] = useState<boolean>(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const auth = getFirebaseAuth();
      if (auth?.currentUser) {
        await auth.currentUser.reload();
        const idToken = await auth.currentUser.getIdToken(true);
        const synced = await syncServerSession({ idToken });
        setFirebaseUser(auth.currentUser);
        setProfile(synced);
        return synced;
      }

      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = (await res.json()) as {
        authenticated: boolean;
        profile: UserProfile | null;
      };
      setProfile(data.profile ?? null);
      return data.profile ?? null;
    } catch {
      return null;
    }
  }, []);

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
            setLoading(false);
          }
          return;
        }

        const idToken = await user.getIdToken();
        const synced = await syncServerSession({ idToken });
        if (active) {
          setProfile(synced);
        }
      } catch {
        // Keep firebaseUser while surfacing server config errors only on explicit action
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [firebaseReady]);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      setError(null);
      const auth = getFirebaseAuth();
      if (!auth) {
        const msg =
          "خدمة تسجيل الدخول غير مهيأة بعد؛ يرجى إضافة مفاتيح Firebase في البيئة.";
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
        setProfile(synced);
        return synced;
      } catch (err) {
        const msg = translateFirebaseError(err);
        setError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const registerWithEmail = useCallback(
    async (input: RegisterWithEmailInput): Promise<UserProfile> => {
      setError(null);
      const auth = getFirebaseAuth();
      if (!auth) {
        const msg =
          "خدمة إنشاء الحساب غير مهيأة بعد؛ يرجى إضافة مفاتيح Firebase في البيئة.";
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

        await sendEmailVerification(credential.user);

        const idToken = await credential.user.getIdToken(true);
        const synced = await syncServerSession({
          idToken,
          requestedRole: input.role,
          displayName: input.displayName.trim(),
          phone: input.phone.trim(),
          officeDetails: input.officeDetails,
        });

        setFirebaseUser(credential.user);
        setProfile(synced);
        return synced;
      } catch (err) {
        const msg = translateFirebaseError(err);
        setError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const loginWithGoogle = useCallback(
    async (
      requestedRole?: Exclude<UserRole, "super_admin">,
      officeDetails?: OfficeRegistrationInput
    ): Promise<UserProfile> => {
      setError(null);
      const auth = getFirebaseAuth();
      if (!auth) {
        const msg =
          "تسجيل الدخول عبر Google غير مهيأ بعد؛ يرجى إضافة مفاتيح Firebase في البيئة.";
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
          officeDetails,
        });
        setFirebaseUser(credential.user);
        setProfile(synced);
        return synced;
      } catch (err) {
        const msg = translateFirebaseError(err);
        setError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    setError(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      const msg = "خدمة استعادة كلمة المرور غير مهيأة بعد.";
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
      await fetch("/api/auth/session", { method: "DELETE" });
    } finally {
      if (auth) {
        await signOut(auth);
      }
      setFirebaseUser(null);
      setProfile(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseReady,
        loading,
        firebaseUser,
        profile,
        error,
        clearError,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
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
