/**
 * Centralized error mapping & safe logging helpers.
 * Ensures technical stack traces, Firebase internals, env names, and tokens
 * never leak to end users while preserving helpful Arabic guidance.
 */

const TECHNICAL_PATTERNS: RegExp[] = [
  /firebase/i,
  /firestore/i,
  /\b(auth|storage|messaging)\/[a-z-]+/i,
  /\bHTTP\s*[45]\d{2}\b/i,
  /status\s*(code\s*)?[45]\d{2}/i,
  /\.env(\.[a-z]+)?\b/i,
  /\b(cloudinary|vercel|nextjs|webpack|turbopack)\b/i,
  /(Unexpected token|SyntaxError|TypeError|ReferenceError|RangeError|FetchError)/i,
  /\b(ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|ERR_[A-Z_]+)\b/i,
  /(\/var\/task|\/src\/|[A-Za-z]:\\|\.(ts|tsx|js|jsx):\d+)/,
  /-----BEGIN\s+[A-Z ]+-----/,
  /Failed to fetch|Load failed|NetworkError when attempting to fetch/i,
];

const KNOWN_CODE_AR: Record<string, string> = {
  "auth/invalid-credential": "بيانات الدخول غير صحيحة، يرجى التحقق من البريد وكلمة المرور.",
  "auth/wrong-password": "كلمة المرور غير صحيحة.",
  "auth/user-not-found": "لا يوجد حساب مسجل بهذا البريد الإلكتروني.",
  "auth/email-already-in-use": "هذا البريد الإلكتروني مسجل مسبقاً في منصة مُلك.",
  "auth/weak-password": "كلمة المرور قصيرة أو ضعيفة؛ يرجى اختيار 6 أحرف على الأقل.",
  "auth/invalid-email": "صيغة البريد الإلكتروني غير صحيحة.",
  "auth/too-many-requests": "تم إجراء محاولات كثيرة متتالية، يرجى الانتظار قليلاً والمحاولة مجدداً.",
  "auth/popup-closed-by-user": "تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.",
  "auth/popup-blocked": "تم حظر النافذة المنبثقة من المتصفح، يرجى السماح بها والمحاولة مجدداً.",
  "auth/unauthorized-domain": "تعذر إتمام تسجيل الدخول عبر Google من هذا النطاق حالياً.",
  "auth/network-request-failed": "تعذر الاتصال بالخدمة، يرجى التحقق من اتصال الإنترنت.",
  "auth/user-disabled": "تم تعليق هذا الحساب، يرجى التواصل مع إدارة المنصة.",
  "auth/requires-recent-login": "يرجى تسجيل الدخول مجدداً لإتمام هذه العملية الحساسة.",
  "messaging/permission-blocked": "الإشعارات محظورة من إعدادات المتصفح لهذا الموقع.",
  "messaging/unsupported-browser": "هذا المتصفح لا يدعم الإشعارات الفورية.",
  "permission-denied": "لا تملك صلاحية تنفيذ هذه العملية.",
  "not-found": "العنصر المطلوب غير موجود أو تم حذفه.",
  "already-exists": "هذا السجل موجود مسبقاً.",
  "resource-exhausted": "تم تجاوز الحد المسموح مؤقتاً، يرجى الانتظار قليلاً.",
  unavailable: "الخدمة مشغولة أو غير متاحة مؤقتاً، يرجى المحاولة بعد قليل.",
  "deadline-exceeded": "استغرقت العملية وقتاً أطول من المعتاد، يرجى المحاولة مجدداً.",
};

export function sanitizeForLog(input: unknown): string {
  const raw =
    input instanceof Error
      ? `${input.name}: ${input.message}`
      : typeof input === "string"
        ? input
        : String(input ?? "");

  return raw
    .replace(/-----BEGIN[\s\S]*?-----END[^\n]*/g, "[REDACTED_KEY]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/[A-Za-z0-9_-]{28,}/g, "[REDACTED_TOKEN]")
    .slice(0, 240);
}

export function isTechnicalMessage(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed) return true;
  if (TECHNICAL_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return true;
  }
  // Reject mostly-English error prose without Arabic characters
  const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
  if (!hasArabic && /^[A-Za-z0-9\s.,:;'"!?()[\]{}_/-]+$/.test(trimmed)) {
    return true;
  }
  return false;
}

function extractErrorCode(err: unknown): string | null {
  if (typeof err === "object" && err !== null && "code" in err) {
    const rawCode = String((err as { code?: unknown }).code ?? "").trim();
    if (rawCode) return rawCode;
  }
  if (err instanceof Error) {
    const match = err.message.match(/\b(auth|messaging|firestore)\/[a-z-]+\b/i);
    if (match) return match[0].toLowerCase();
  }
  return null;
}

export function toSafeArabicError(
  err: unknown,
  fallback = "حدث خطأ غير متوقع، يرجى المحاولة لاحقاً."
): string {
  const code = extractErrorCode(err);
  if (code && KNOWN_CODE_AR[code]) {
    return KNOWN_CODE_AR[code];
  }

  if (err instanceof Error) {
    const msg = err.message.trim();
    if (/Failed to fetch|NetworkError|Load failed|network/i.test(msg)) {
      return "تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً.";
    }
    if (!isTechnicalMessage(msg)) {
      return msg;
    }
  } else if (typeof err === "string" && !isTechnicalMessage(err)) {
    return err.trim();
  }

  return fallback;
}

export function mapHttpStatusToArabicError(
  status: number,
  serverMessage?: string,
  fallback = "تعذر إتمام الطلب، يرجى المحاولة مجدداً."
): string {
  if (status === 429) {
    return "تم إرسال طلبات كثيرة متتالية، يرجى الانتظار قليلاً ثم المحاولة مجدداً.";
  }
  if (status === 401) {
    return serverMessage && !isTechnicalMessage(serverMessage)
      ? serverMessage
      : "انتهت جلسة العمل، يرجى تسجيل الدخول مجدداً.";
  }
  if (status === 403) {
    return serverMessage && !isTechnicalMessage(serverMessage)
      ? serverMessage
      : "لا تملك الصلاحية لتنفيذ هذا الإجراء.";
  }
  if (status === 404) {
    return serverMessage && !isTechnicalMessage(serverMessage)
      ? serverMessage
      : "العنصر المطلوب غير موجود.";
  }
  if (status >= 500) {
    return fallback;
  }
  if (serverMessage && !isTechnicalMessage(serverMessage)) {
    return serverMessage;
  }
  return fallback;
}
