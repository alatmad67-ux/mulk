import { NextResponse } from "next/server";
import { requireSuperAdmin, writeAuditLog } from "@/lib/auth/server";
import { fetchPlatformSettings } from "@/lib/data/public-queries";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  AdPackageConfig,
  PlatformSettings,
  PromoBannerItem,
} from "@/types/domain";

interface UpdateSettingsBody {
  packages?: unknown;
  availabilityReminderDays?: unknown;
  karbalaDistricts?: unknown;
  promoBanners?: unknown;
  paymentGateways?: {
    manualEnabled?: boolean;
    electronicEnabled?: boolean;
    electronicProviderLabel?: string | null;
  };
}

export async function GET() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const settings = await fetchPlatformSettings();
  return NextResponse.json({ settings: settings.data });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: UpdateSettingsBody;
  try {
    body = (await request.json()) as UpdateSettingsBody;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const current = (await fetchPlatformSettings()).data;
  let nextPackages = current.packages;

  if (Array.isArray(body.packages)) {
    const validated: AdPackageConfig[] = [];
    for (const pkg of body.packages) {
      if (
        !pkg ||
        (pkg.code !== "basic_listing" && pkg.code !== "listing_with_photo")
      ) {
        return NextResponse.json(
          { error: "رمز الباقة غير صالح." },
          { status: 400 }
        );
      }
      const price = Number(pkg.priceIqd);
      if (!Number.isFinite(price) || price < 0 || price > 50_000_000) {
        return NextResponse.json(
          { error: "سعر الباقة بالدينار العراقي غير صالح." },
          { status: 400 }
        );
      }
      validated.push({
        code: pkg.code,
        nameAr: String(pkg.nameAr ?? "").trim().slice(0, 80) || pkg.code,
        descriptionAr: String(pkg.descriptionAr ?? "").trim().slice(0, 260),
        priceIqd: Math.round(price),
        includesPhotography: Boolean(pkg.includesPhotography),
        isActive: Boolean(pkg.isActive ?? true),
        featuresAr: Array.isArray(pkg.featuresAr)
          ? pkg.featuresAr.map((f: unknown) => String(f).slice(0, 120))
          : [],
      });
    }
    if (validated.length > 0) {
      nextPackages = validated;
    }
  }

  const reminderDays = Number(
    body.availabilityReminderDays ?? current.availabilityReminderDays
  );
  if (!Number.isFinite(reminderDays) || reminderDays < 7 || reminderDays > 180) {
    return NextResponse.json(
      { error: "مدة التذكير بتأكيد التوفر يجب أن تكون بين 7 و 180 يوماً." },
      { status: 400 }
    );
  }

  const nextDistricts = Array.isArray(body.karbalaDistricts)
    ? body.karbalaDistricts
        .map((d) => String(d ?? "").trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 60)
    : current.karbalaDistricts;

  const nextBanners: PromoBannerItem[] = Array.isArray(body.promoBanners)
    ? body.promoBanners
        .filter((b): b is Record<string, unknown> => typeof b === "object" && b !== null)
        .map((b, idx) => ({
          id: String(b.id ?? `banner-${idx}-${Date.now()}`).slice(0, 64),
          title: String(b.title ?? "").trim().slice(0, 100),
          subtitle: String(b.subtitle ?? "").trim().slice(0, 200),
          ctaLabel: String(b.ctaLabel ?? "اكتشف الآن").trim().slice(0, 40),
          link:
            typeof b.link === "string" && b.link.trim().startsWith("/")
              ? b.link.trim().slice(0, 200)
              : "/properties",
          imageUrl:
            typeof b.imageUrl === "string" &&
            b.imageUrl.trim().startsWith("https://res.cloudinary.com/")
              ? b.imageUrl.trim().slice(0, 500)
              : null,
          isActive: Boolean(b.isActive ?? true),
          expiresAt:
            typeof b.expiresAt === "string" && b.expiresAt.trim()
              ? b.expiresAt.trim().slice(0, 40)
              : null,
          createdAt:
            typeof b.createdAt === "string" && b.createdAt.trim()
              ? b.createdAt.trim().slice(0, 40)
              : new Date().toISOString(),
        }))
        .filter((b) => b.title.length >= 2)
        .slice(0, 10)
    : (current.promoBanners ?? []);

  const nowIso = new Date().toISOString();
  const nextSettings: PlatformSettings = {
    ...current,
    packages: nextPackages,
    karbalaDistricts: nextDistricts.length > 0 ? nextDistricts : current.karbalaDistricts,
    promoBanners: nextBanners,
    availabilityReminderDays: Math.round(reminderDays),
    paymentGateways: {
      manualEnabled:
        body.paymentGateways?.manualEnabled ??
        current.paymentGateways.manualEnabled,
      // Keep electronic gateway disabled unless explicitly configured via secure integration
      electronicEnabled: false,
      electronicProviderLabel:
        body.paymentGateways?.electronicProviderLabel ??
        current.paymentGateways.electronicProviderLabel,
    },
    updatedByAdminUid: auth.user.uid,
    updatedAt: nowIso,
  };

  const admin = getAdminServices()!;
  await admin.db
    .collection(COLLECTIONS.SETTINGS)
    .doc("platform")
    .set(nextSettings);

  await writeAuditLog({
    actorUid: auth.user.uid,
    actorRole: "super_admin",
    action: "platform_settings_updated",
    targetCollection: COLLECTIONS.SETTINGS,
    targetId: "platform",
    summary: "تحديث إعدادات الباقات والتذكير الدوري من لوحة المدير العام.",
  });

  return NextResponse.json({ ok: true, settings: nextSettings });
}
