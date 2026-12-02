import { connection } from "next/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { DEFAULT_PLATFORM_SETTINGS } from "@/lib/constants/packages";
import type {
  PlatformSettings,
  PropertyImageRecord,
  PropertyListing,
  PropertyPurpose,
  PropertyType,
  RealEstateOffice,
} from "@/types/domain";

export interface PublicQueryResult<T> {
  configured: boolean;
  data: T;
  error: string | null;
}

export interface PropertyFilterParams {
  purpose?: PropertyPurpose;
  propertyType?: PropertyType;
  district?: string;
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  bedrooms?: number;
  sort?: "newest" | "most_viewed" | "price_asc" | "price_desc";
  limit?: number;
}

export async function fetchPlatformSettings(): Promise<
  PublicQueryResult<PlatformSettings>
> {
  await connection();
  const admin = getAdminServices();
  if (!admin) {
    return {
      configured: false,
      data: DEFAULT_PLATFORM_SETTINGS,
      error: null,
    };
  }

  try {
    const snap = await admin.db
      .collection(COLLECTIONS.SETTINGS)
      .doc("platform")
      .get();
    if (!snap.exists) {
      return {
        configured: true,
        data: DEFAULT_PLATFORM_SETTINGS,
        error: null,
      };
    }
    const stored = snap.data() as Partial<PlatformSettings>;
    return {
      configured: true,
      data: {
        ...DEFAULT_PLATFORM_SETTINGS,
        ...stored,
        id: "platform",
        packages:
          Array.isArray(stored.packages) && stored.packages.length > 0
            ? stored.packages
            : DEFAULT_PLATFORM_SETTINGS.packages,
      },
      error: null,
    };
  } catch {
    return {
      configured: true,
      data: DEFAULT_PLATFORM_SETTINGS,
      error: "تعذر قراءة إعدادات المنصة من قاعدة البيانات.",
    };
  }
}

export async function fetchApprovedProperties(
  filters: PropertyFilterParams = {}
): Promise<PublicQueryResult<PropertyListing[]>> {
  await connection();
  const admin = getAdminServices();
  if (!admin) {
    return { configured: false, data: [], error: null };
  }

  try {
    let query: FirebaseFirestore.Query = admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .where("moderationStatus", "==", "approved");

    if (filters.purpose) {
      query = query.where("purpose", "==", filters.purpose);
    }
    if (filters.propertyType) {
      query = query.where("propertyType", "==", filters.propertyType);
    }
    if (filters.district) {
      query = query.where("district", "==", filters.district);
    }

    const snap = await query.limit(filters.limit ?? 48).get();
    let items = snap.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }) as PropertyListing)
      .filter((item) =>
        ["available", "reserved", "sold", "rented"].includes(
          item.availabilityStatus
        )
      );

    if (typeof filters.minPrice === "number") {
      items = items.filter((item) => item.priceIqd >= filters.minPrice!);
    }
    if (typeof filters.maxPrice === "number") {
      items = items.filter((item) => item.priceIqd <= filters.maxPrice!);
    }
    if (typeof filters.minArea === "number") {
      items = items.filter((item) => item.areaSqm >= filters.minArea!);
    }
    if (typeof filters.bedrooms === "number") {
      items = items.filter((item) => (item.bedrooms ?? 0) >= filters.bedrooms!);
    }

    const sort = filters.sort ?? "newest";
    items.sort((a, b) => {
      if (sort === "most_viewed") return (b.viewsCount ?? 0) - (a.viewsCount ?? 0);
      if (sort === "price_asc") return (a.priceIqd ?? 0) - (b.priceIqd ?? 0);
      if (sort === "price_desc") return (b.priceIqd ?? 0) - (a.priceIqd ?? 0);
      return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    });

    return { configured: true, data: items, error: null };
  } catch {
    return {
      configured: true,
      data: [],
      error: "تعذر تحميل العقارات من Firestore حالياً.",
    };
  }
}

export async function fetchHomeShowcaseProperties(): Promise<
  PublicQueryResult<{
    featured: PropertyListing[];
    latest: PropertyListing[];
    mostViewed: PropertyListing[];
  }>
> {
  const result = await fetchApprovedProperties({ limit: 36, sort: "newest" });
  if (!result.configured) {
    return {
      configured: false,
      data: { featured: [], latest: [], mostViewed: [] },
      error: null,
    };
  }

  const featured = result.data.filter((item) => item.isFeatured).slice(0, 6);
  const latest = result.data.slice(0, 6);
  const mostViewed = [...result.data]
    .sort((a, b) => (b.viewsCount ?? 0) - (a.viewsCount ?? 0))
    .slice(0, 6);

  return {
    configured: true,
    data: { featured, latest, mostViewed },
    error: result.error,
  };
}

export async function fetchApprovedPropertyById(id: string): Promise<
  PublicQueryResult<{
    property: PropertyListing | null;
    images: PropertyImageRecord[];
  }>
> {
  await connection();
  const admin = getAdminServices();
  if (!admin) {
    return {
      configured: false,
      data: { property: null, images: [] },
      error: null,
    };
  }

  try {
    const docSnap = await admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .doc(id)
      .get();
    if (!docSnap.exists) {
      return {
        configured: true,
        data: { property: null, images: [] },
        error: null,
      };
    }

    const property = { id: docSnap.id, ...docSnap.data() } as PropertyListing;
    if (
      property.moderationStatus !== "approved" ||
      !["available", "reserved", "sold", "rented"].includes(
        property.availabilityStatus
      )
    ) {
      return {
        configured: true,
        data: { property: null, images: [] },
        error: null,
      };
    }

    let images: PropertyImageRecord[] = [];
    try {
      const imagesSnap = await admin.db
        .collection(COLLECTIONS.PROPERTY_IMAGES)
        .where("propertyId", "==", id)
        .get();

      images = imagesSnap.docs
        .map(
          (imgDoc) => ({ id: imgDoc.id, ...imgDoc.data() }) as PropertyImageRecord
        )
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    } catch {
      images = [];
    }

    return {
      configured: true,
      data: { property, images },
      error: null,
    };
  } catch {
    return {
      configured: true,
      data: { property: null, images: [] },
      error: "تعذر جلب تفاصيل العقار.",
    };
  }
}

export async function fetchPropertyByIdForAuthorizedViewer(
  id: string,
  viewer: { uid: string; role: string; officeId: string | null }
): Promise<{ property: PropertyListing | null; images: PropertyImageRecord[] }> {
  const admin = getAdminServices();
  if (!admin) return { property: null, images: [] };

  try {
    const docSnap = await admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .doc(id)
      .get();
    if (!docSnap.exists) return { property: null, images: [] };

    const property = { id: docSnap.id, ...docSnap.data() } as PropertyListing;
    const allowed =
      viewer.role === "super_admin" ||
      property.ownerUid === viewer.uid ||
      (viewer.role === "office" &&
        Boolean(viewer.officeId) &&
        property.officeId === viewer.officeId);

    if (!allowed) return { property: null, images: [] };

    const imagesSnap = await admin.db
      .collection(COLLECTIONS.PROPERTY_IMAGES)
      .where("propertyId", "==", id)
      .get();
    const images = imagesSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as PropertyImageRecord)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return { property, images };
  } catch {
    return { property: null, images: [] };
  }
}

export async function fetchActiveOffices(): Promise<
  PublicQueryResult<RealEstateOffice[]>
> {
  await connection();
  const admin = getAdminServices();
  if (!admin) {
    return { configured: false, data: [], error: null };
  }

  try {
    const snap = await admin.db
      .collection(COLLECTIONS.OFFICES)
      .where("status", "==", "active")
      .orderBy("createdAt", "desc")
      .limit(36)
      .get();

    const offices = snap.docs.map(
      (doc) => ({ id: doc.id, ...doc.data() }) as RealEstateOffice
    );

    return { configured: true, data: offices, error: null };
  } catch {
    return {
      configured: true,
      data: [],
      error: "تعذر تحميل قائمة المكاتب العقارية.",
    };
  }
}

export async function fetchActiveOfficeBySlug(slug: string): Promise<
  PublicQueryResult<{
    office: RealEstateOffice | null;
    listings: PropertyListing[];
  }>
> {
  await connection();
  const admin = getAdminServices();
  if (!admin) {
    return {
      configured: false,
      data: { office: null, listings: [] },
      error: null,
    };
  }

  try {
    const officeSnap = await admin.db
      .collection(COLLECTIONS.OFFICES)
      .where("slug", "==", slug)
      .where("status", "==", "active")
      .limit(1)
      .get();

    if (officeSnap.empty) {
      return {
        configured: true,
        data: { office: null, listings: [] },
        error: null,
      };
    }

    const officeDoc = officeSnap.docs[0];
    const office = { id: officeDoc.id, ...officeDoc.data() } as RealEstateOffice;

    const listingsSnap = await admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .where("officeId", "==", office.id)
      .where("moderationStatus", "==", "approved")
      .orderBy("createdAt", "desc")
      .limit(24)
      .get();

    const listings = listingsSnap.docs.map(
      (doc) => ({ id: doc.id, ...doc.data() }) as PropertyListing
    );

    return {
      configured: true,
      data: { office, listings },
      error: null,
    };
  } catch {
    return {
      configured: true,
      data: { office: null, listings: [] },
      error: "تعذر تحميل ملف المكتب العقاري.",
    };
  }
}
