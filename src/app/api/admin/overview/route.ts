import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/server";
import { fetchPlatformSettings } from "@/lib/data/public-queries";
import { getServerIntegrationReadiness } from "@/lib/env";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  AuditLogEntry,
  CommissionRecord,
  Conversation,
  PaymentRecord,
  PhotographyBooking,
  PropertyListing,
  PropertyRequest,
  RealEstateOffice,
  UserProfile,
  ViewingAppointment,
} from "@/types/domain";

export async function GET() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = getAdminServices()!;
  const [
    propertiesSnap,
    usersSnap,
    officesSnap,
    requestsSnap,
    viewingsSnap,
    paymentsSnap,
    photographySnap,
    commissionsSnap,
    conversationsSnap,
    auditLogsSnap,
    settingsResult,
  ] = await Promise.all([
    admin.db
      .collection(COLLECTIONS.PROPERTIES)
      .orderBy("createdAt", "desc")
      .limit(80)
      .get(),
    admin.db
      .collection(COLLECTIONS.USERS)
      .orderBy("createdAt", "desc")
      .limit(80)
      .get(),
    admin.db
      .collection(COLLECTIONS.OFFICES)
      .orderBy("createdAt", "desc")
      .limit(60)
      .get(),
    admin.db
      .collection(COLLECTIONS.PROPERTY_REQUESTS)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get(),
    admin.db
      .collection(COLLECTIONS.VIEWINGS)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get(),
    admin.db
      .collection(COLLECTIONS.PAYMENTS)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get(),
    admin.db
      .collection(COLLECTIONS.PHOTOGRAPHY_BOOKINGS)
      .orderBy("createdAt", "desc")
      .limit(40)
      .get(),
    admin.db
      .collection(COLLECTIONS.COMMISSIONS)
      .orderBy("createdAt", "desc")
      .limit(40)
      .get(),
    admin.db
      .collection(COLLECTIONS.CONVERSATIONS)
      .orderBy("lastMessageAt", "desc")
      .limit(40)
      .get(),
    admin.db
      .collection(COLLECTIONS.AUDIT_LOGS)
      .orderBy("createdAt", "desc")
      .limit(40)
      .get(),
    fetchPlatformSettings(),
  ]);

  const properties = propertiesSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as PropertyListing
  );
  const users = usersSnap.docs.map(
    (d) => ({ uid: d.id, ...d.data() }) as UserProfile
  );
  const offices = officesSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as RealEstateOffice
  );
  const requests = requestsSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as PropertyRequest
  );
  const viewings = viewingsSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as ViewingAppointment
  );
  const payments = paymentsSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as PaymentRecord
  );
  const photographyBookings = photographySnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as PhotographyBooking
  );
  const commissions = commissionsSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as CommissionRecord
  );
  const conversations = conversationsSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as Conversation
  );
  const auditLogs = auditLogsSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as AuditLogEntry
  );

  const pendingOffices = offices.filter((o) => o.status === "pending_approval");
  const pendingProperties = properties.filter(
    (p) => p.moderationStatus === "pending_review"
  );

  const stats = {
    totalProperties: properties.length,
    approvedProperties: properties.filter((p) => p.moderationStatus === "approved")
      .length,
    pendingProperties: pendingProperties.length,
    soldOrRentedCount: properties.filter(
      (p) => p.availabilityStatus === "sold" || p.availabilityStatus === "rented"
    ).length,
    totalUsers: users.length,
    totalOffices: offices.length,
    activeOffices: offices.filter((o) => o.status === "active").length,
    pendingOffices: pendingOffices.length,
    openRequests: requests.filter((r) => r.status === "open").length,
    pendingViewings: viewings.filter((v) => v.status === "requested").length,
    pendingPayments: payments.filter((p) => p.status === "pending_verification")
      .length,
    totalPaidIqd: payments
      .filter((p) => p.status === "paid")
      .reduce((acc, p) => acc + (p.amountIqd || 0), 0),
  };

  return NextResponse.json({
    integrations: getServerIntegrationReadiness(),
    stats,
    properties,
    users,
    offices,
    pendingOffices,
    pendingProperties,
    requests,
    viewings,
    payments,
    photographyBookings,
    commissions,
    conversations,
    auditLogs,
    settings: settingsResult.data,
  });
}
