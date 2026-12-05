import { NextResponse } from "next/server";
import { requireServerUser } from "@/lib/auth/server";
import {
  createSignedCloudinaryUpload,
  isAllowedImageMime,
  isAllowedUploadPurpose,
  MAX_IMAGE_BYTES,
} from "@/lib/cloudinary/server";
import { isCloudinaryConfigured } from "@/lib/env";
import { sanitizeForLog } from "@/lib/errors";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/security/rate-limit";

interface SignBody {
  purpose?: unknown;
  mimeType?: unknown;
  fileSizeBytes?: unknown;
}

export async function POST(request: Request) {
  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      {
        error: "خدمة رفع الصور غير متاحة مؤقتاً، يرجى المحاولة لاحقاً.",
      },
      { status: 503 }
    );
  }

  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit({
    key: `cloudinary:sign:${auth.user.uid}`,
    limit: 35,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  let body: SignBody;
  try {
    body = (await request.json()) as SignBody;
  } catch {
    return NextResponse.json(
      { error: "بيانات الطلب غير صالحة." },
      { status: 400 }
    );
  }

  if (!isAllowedUploadPurpose(body.purpose)) {
    return NextResponse.json(
      { error: "غرض رفع الصورة غير مسموح به." },
      { status: 400 }
    );
  }

  if (!isAllowedImageMime(body.mimeType)) {
    return NextResponse.json(
      { error: "صيغة الملف غير مدعومة. المسموح: JPG، PNG، WebP، AVIF." },
      { status: 400 }
    );
  }

  const fileSizeBytes = Number(body.fileSizeBytes);
  if (
    !Number.isFinite(fileSizeBytes) ||
    fileSizeBytes <= 0 ||
    fileSizeBytes > MAX_IMAGE_BYTES
  ) {
    return NextResponse.json(
      { error: "حجم الصورة يجب أن يكون بين 1 بايت و 8 ميغابايت كحد أقصى." },
      { status: 400 }
    );
  }

  // Restrict property image uploads to verified owners, active/pending offices (logos/covers), or super_admin
  const { role, accountStatus } = auth.user.profile;
  if (
    body.purpose === "property" &&
    !["owner", "office", "super_admin"].includes(role)
  ) {
    return NextResponse.json(
      { error: "رفع صور العقارات مخصص لأصحاب العقارات والمكاتب والإدارة." },
      { status: 403 }
    );
  }

  if (
    body.purpose === "property" &&
    role === "office" &&
    accountStatus !== "active"
  ) {
    return NextResponse.json(
      { error: "يجب تفعيل حساب المكتب العقاري من الإدارة قبل رفع صور العقارات." },
      { status: 403 }
    );
  }

  try {
    const signed = createSignedCloudinaryUpload({
      uid: auth.user.uid,
      purpose: body.purpose,
    });

    return NextResponse.json(signed);
  } catch (err) {
    console.error("[cloudinary/sign]", sanitizeForLog(err));
    return NextResponse.json(
      { error: "تعذر تجهيز رفع الصورة حالياً، يرجى المحاولة مجدداً." },
      { status: 500 }
    );
  }
}
