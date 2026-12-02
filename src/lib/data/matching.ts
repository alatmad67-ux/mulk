import { FieldValue } from "firebase-admin/firestore";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { dispatchNotification } from "@/lib/notifications/service";
import { PROPERTY_TYPE_LABELS } from "@/lib/constants/karbala";
import { formatPriceIqd } from "@/lib/utils";
import type { PropertyListing, PropertyRequest } from "@/types/domain";

export async function matchPropertyWithOpenRequests(
  property: PropertyListing
): Promise<number> {
  if (
    property.moderationStatus !== "approved" ||
    property.availabilityStatus !== "available"
  ) {
    return 0;
  }

  const admin = getAdminServices();
  if (!admin) return 0;

  const snap = await admin.db
    .collection(COLLECTIONS.PROPERTY_REQUESTS)
    .where("status", "in", ["open", "matched"])
    .where("purpose", "==", property.purpose)
    .where("propertyType", "==", property.propertyType)
    .limit(100)
    .get();

  let matchedCount = 0;
  const nowIso = new Date().toISOString();

  for (const doc of snap.docs) {
    const req = { id: doc.id, ...doc.data() } as PropertyRequest;

    if (
      req.preferredDistricts?.length > 0 &&
      !req.preferredDistricts.includes(property.district)
    ) {
      continue;
    }

    if (req.minBudgetIqd !== null && property.priceIqd < req.minBudgetIqd) {
      continue;
    }
    if (req.maxBudgetIqd !== null && property.priceIqd > req.maxBudgetIqd) {
      continue;
    }
    if (req.minAreaSqm !== null && property.areaSqm < req.minAreaSqm) {
      continue;
    }
    if (
      req.bedrooms !== null &&
      property.bedrooms !== null &&
      property.bedrooms < req.bedrooms
    ) {
      continue;
    }

    if (req.matchedPropertyIds?.includes(property.id)) {
      continue;
    }

    await doc.ref.update({
      status: "matched",
      matchedPropertyIds: FieldValue.arrayUnion(property.id),
      updatedAt: nowIso,
    });

    matchedCount += 1;

    await dispatchNotification({
      recipientUid: req.customerUid,
      eventType: "request_matched",
      title: "عقار جديد يطابق طلبك في كربلاء",
      body: `تم نشر ${PROPERTY_TYPE_LABELS[property.propertyType]} في ${property.district} بسعر ${formatPriceIqd(property.priceIqd)}.`,
      link: `/properties/${property.id}`,
      dedupeKey: `req_match_${req.id}_${property.id}`,
    });
  }

  return matchedCount;
}
