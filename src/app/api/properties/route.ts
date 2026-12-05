import { NextResponse } from "next/server";
import { requireServerUser, writeAuditLog } from "@/lib/auth/server";
import { fetchPlatformSettings } from "@/lib/data/public-queries";
import { matchPropertyWithOpenRequests } from "@/lib/data/matching";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/security/rate-limit";
import { generatePropertyCode } from "@/lib/utils";
import type {
  ModerationStatus,
  PackageCode,
  PropertyImageRecord,
  PropertyListing,
  PropertyPurpose,
  PropertyType,
  RealEstateOffice,
} from "@/types/domain";

interface UploadedImageInput {
  publicId?: string;
  secureUrl?: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
}

interface CreatePropertyBody {
  title?: unknown;
  description?: unknown;
  purpose?: unknown;
  propertyType?: unknown;
  district?: unknown;
  addressDetails?: unknown;
  lat?: unknown;
  lng?: unknown;
  priceIqd?: unknown;
  isNegotiable?: unknown;
  areaSqm?: unknown;
  bedrooms?: unknown;
  bathrooms?: unknown;
  livingRooms?: unknown;
  floors?: unknown;
  frontageMeters?: unknown;
  deedType?: unknown;
  features?: unknown;
  packageCode?: unknown;
  isFeatured?: unknown;
  submitAction?: unknown; // "draft" | "submit" | "publish_direct"
  images?: unknown;
}

const VALID_PURPOSES: PropertyPurpose[] = ["sale", "rent"];
const VALID_TYPES: PropertyType[] = [
  "house",
  "apartment",
  "villa",
  "land",
  "commercial",
  "building",
  "farm",
];

function toOptionalPositiveInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

export async function POST(request: Request) {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { profile } = auth.user;
  if (!["owner", "office", "super_admin"].includes(profile.role)) {
    return NextResponse.json(
      { error: "إضافة العقارات متاحة لأصحاب العقارات والمكاتب والمدير فقط." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit({
    key: `properties:create:${auth.user.uid}`,
    limit: 12,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSec);
  }

  if (profile.role === "office" && profile.accountStatus !== "active") {
    return NextResponse.json(
      { error: "يجب اعتماد حساب المكتب العقاري من الإدارة قبل نشر العقارات." },
      { status: 403 }
    );
  }

  let body: CreatePropertyBody;
  try {
    body = (await request.json()) as CreatePropertyBody;
  } catch {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 140) : "";
  const description =
    typeof body.description === "string" ? body.description.trim().slice(0, 4000) : "";
  const purpose = body.purpose as PropertyPurpose;
  const propertyType = body.propertyType as PropertyType;
  const district =
    typeof body.district === "string" ? body.district.trim().slice(0, 80) : "";
  const priceIqd = Number(body.priceIqd);
  const areaSqm = Number(body.areaSqm);

  if (title.length < 4 || !VALID_PURPOSES.includes(purpose) || !VALID_TYPES.includes(propertyType) || !district) {
    return NextResponse.json(
      { error: "يرجى إكمال العنوان والغرض ونوع العقار والمنطقة بشكل صحيح." },
      { status: 400 }
    );
  }

  if (!Number.isFinite(priceIqd) || priceIqd < 0 || !Number.isFinite(areaSqm) || areaSqm <= 0) {
    return NextResponse.json(
      { error: "يرجى إدخال سعر ومساحة صحيحين." },
      { status: 400 }
    );
  }

  const admin = getAdminServices()!;
  const settings = (await fetchPlatformSettings()).data;
  const packageCode: PackageCode =
    body.packageCode === "listing_with_photo" ? "listing_with_photo" : "basic_listing";
  const selectedPackage =
    settings.packages.find((p) => p.code === packageCode) ?? settings.packages[0];

  const rawAction =
    typeof body.submitAction === "string" ? body.submitAction : "submit";
  let moderationStatus: ModerationStatus = "pending_review";
  if (rawAction === "draft") {
    moderationStatus = "draft";
  } else if (rawAction === "publish_direct" && profile.role === "super_admin") {
    moderationStatus = "approved";
  }

  let officeName: string | null = null;
  if (profile.role === "office" && profile.officeId) {
    const officeSnap = await admin.db
      .collection(COLLECTIONS.OFFICES)
      .doc(profile.officeId)
      .get();
    if (officeSnap.exists) {
      officeName = (officeSnap.data() as RealEstateOffice).name;
    }
  }

  const rawImages = Array.isArray(body.images) ? (body.images as UploadedImageInput[]) : [];
  const validImages = rawImages
    .filter(
      (img) =>
        typeof img?.secureUrl === "string" &&
        img.secureUrl.startsWith("https://res.cloudinary.com/")
    )
    .slice(0, 15);

  const nowIso = new Date().toISOString();
  const propertyRef = admin.db.collection(COLLECTIONS.PROPERTIES).doc();
  const reminderDays = settings.availabilityReminderDays ?? 30;
  const nextReminderIso = new Date(
    Date.now() + reminderDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const lat = Number(body.lat);
  const lng = Number(body.lng);

  const newProperty: Omit<PropertyListing, "id"> = {
    propertyCode: generatePropertyCode(propertyRef.id),
    title,
    description,
    purpose,
    propertyType,
    district,
    addressDetails:
      typeof body.addressDetails === "string"
        ? body.addressDetails.trim().slice(0, 200)
        : "",
    location: {
      lat: Number.isFinite(lat) && lat !== 0 ? lat : null,
      lng: Number.isFinite(lng) && lng !== 0 ? lng : null,
    },
    priceIqd: Math.round(priceIqd),
    isNegotiable: Boolean(body.isNegotiable),
    currency: "IQD",
    areaSqm: Math.round(areaSqm),
    bedrooms: toOptionalPositiveInt(body.bedrooms),
    bathrooms: toOptionalPositiveInt(body.bathrooms),
    livingRooms: toOptionalPositiveInt(body.livingRooms),
    floors: toOptionalPositiveInt(body.floors),
    frontageMeters: toOptionalPositiveInt(body.frontageMeters),
    deedType:
      typeof body.deedType === "string" ? body.deedType.trim().slice(0, 80) : "",
    features: Array.isArray(body.features)
      ? body.features
          .filter((f): f is string => typeof f === "string")
          .slice(0, 20)
      : [],
    ownerUid: profile.uid,
    ownerRole: profile.role as "owner" | "office" | "super_admin",
    officeId: profile.role === "office" ? profile.officeId : null,
    officeName,
    managedByAdmin: profile.role !== "office",
    packageCode,
    packageFeeIqd:
      profile.role === "super_admin" ? 0 : selectedPackage?.priceIqd ?? 10000,
    paymentStatus: profile.role === "super_admin" ? "paid" : "unpaid",
    moderationStatus,
    moderationNotes: null,
    availabilityStatus: "available",
    isFeatured:
      profile.role === "super_admin" ? Boolean(body.isFeatured) : false,
    viewsCount: 0,
    favoritesCount: 0,
    coverImageUrl: validImages[0]?.secureUrl ?? null,
    lastAvailabilityConfirmedAt: nowIso,
    nextAvailabilityReminderAt:
      moderationStatus === "approved" ? nextReminderIso : null,
    publishedAt: moderationStatus === "approved" ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const batch = admin.db.batch();
  batch.set(propertyRef, newProperty);

  validImages.forEach((img, index) => {
    const imgRef = admin.db.collection(COLLECTIONS.PROPERTY_IMAGES).doc();
    const imgRecord: Omit<PropertyImageRecord, "id"> = {
      propertyId: propertyRef.id,
      ownerUid: profile.uid,
      publicId: String(img.publicId ?? ""),
      secureUrl: String(img.secureUrl),
      width: Number(img.width) || 1200,
      height: Number(img.height) || 800,
      format: String(img.format ?? "webp"),
      bytes: Number(img.bytes) || 0,
      order: index,
      isCover: index === 0,
      caption: "",
      createdAt: nowIso,
    };
    batch.set(imgRef, imgRecord);
  });

  await batch.commit();

  if (profile.role === "super_admin") {
    await writeAuditLog({
      actorUid: profile.uid,
      actorRole: "super_admin",
      action: "admin_create_property",
      targetCollection: COLLECTIONS.PROPERTIES,
      targetId: propertyRef.id,
      summary: `إضافة عقار مباشر من المدير العام: ${title}`,
      metadata: { moderationStatus, isFeatured: newProperty.isFeatured },
    });
  }

  let matchedRequests = 0;
  if (moderationStatus === "approved") {
    matchedRequests = await matchPropertyWithOpenRequests({
      id: propertyRef.id,
      ...newProperty,
    });
  }

  return NextResponse.json(
    {
      ok: true,
      id: propertyRef.id,
      property: { id: propertyRef.id, ...newProperty },
      matchedRequests,
    },
    { status: 201 }
  );
}
