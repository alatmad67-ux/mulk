import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/server";
import { fetchPlatformSettings } from "@/lib/data/public-queries";
import { getServerIntegrationReadiness } from "@/lib/env";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  AuditLogEntry,
  PropertyListing,
  RealEstateOffice,
} from "@/types/domain";

export async function GET() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices()!;
  const [
    pendingOfficesSnap,
    pendingPropertiesSnap,
    auditLogsSnap,
    settingsResult,
  ] = await Promise.all([
    admin.db
      .collection(COLLECTIONS.OFFICES)
      .where("status", "==", "pending_approval")
      .limit(20)
      .get(),
    admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .where("moderationStatus", "==", "pending_review")
      .limit(20)
      .get(),
    admin.db
      .collection(COLLECTIONS.AUDIT_LOGS)
      .orderBy("createdAt", "desc")
      .limit(20)
      .get(),
    fetchPlatformSettings(),
  ]);

  const pendingOffices = pendingOfficesSnap.docs.map(
    (doc) => ({ id: doc.id, ...doc.data() }) as RealEstateOffice
  );
  const pendingProperties = pendingPropertiesSnap.docs.map(
    (doc) => ({ id: doc.id, ...doc.data() }) as PropertyListing
  );
  const auditLogs = auditLogsSnap.docs.map(
    (doc) => ({ id: doc.id, ...doc.data() }) as AuditLogEntry
  );

  return NextResponse.json({
    integrations: getServerIntegrationReadiness(),
    pendingOffices,
    pendingProperties,
    auditLogs,
    settings: settingsResult.data,
  });
}
