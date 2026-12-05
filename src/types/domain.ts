export type UserRole = "customer" | "owner" | "office" | "super_admin";

export type AccountStatus = "active" | "pending_approval" | "suspended";

export type OfficeStatus =
  | "pending_approval"
  | "active"
  | "suspended"
  | "rejected";

export type PropertyPurpose = "sale" | "rent";

export type PropertyType =
  | "house"
  | "apartment"
  | "villa"
  | "land"
  | "commercial"
  | "building"
  | "farm";

export type ModerationStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "rejected"
  | "changes_requested";

export type AvailabilityStatus =
  | "available"
  | "reserved"
  | "sold"
  | "rented"
  | "archived";

export type PaymentStatus = "unpaid" | "pending_verification" | "paid" | "rejected" | "refunded";

export type PackageCode = "basic_listing" | "listing_with_photo";

export type NotificationEventType =
  | "new_message"
  | "listing_approved"
  | "listing_rejected"
  | "viewing_requested"
  | "viewing_confirmed"
  | "property_status_changed"
  | "request_matched"
  | "availability_reminder"
  | "payment_commission_update"
  | "promotional_campaign";

export interface NotificationPreferences {
  inApp: boolean;
  pushEnabled: boolean;
  mutedEvents: NotificationEventType[];
}

export interface UserProfile {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  phone: string;
  photoURL: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  officeId: string | null;
  onboardingCompleted?: boolean;
  fcmTokens: string[];
  notificationPrefs: NotificationPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionAgreementSummary {
  type: "percentage" | "fixed";
  ratePercent: number | null;
  fixedAmountIqd: number | null;
  notes: string;
  updatedAt: string;
}

export interface RealEstateOffice {
  id: string;
  ownerUid: string;
  name: string;
  responsibleName?: string;
  email?: string;
  slug: string;
  previousSlugs?: string[];
  licenseNumber: string;
  governorate?: string;
  district: string;
  address: string;
  location?: PropertyLocation | null;
  phone: string;
  whatsapp: string;
  bio: string;
  services?: string[];
  establishedYear?: number | null;
  logoUrl: string | null;
  coverUrl: string | null;
  status: OfficeStatus;
  verifiedByAdmin: boolean;
  rejectionReason?: string | null;
  reviewedByAdminUid?: string | null;
  reviewedAt?: string | null;
  reviewsCount?: number;
  ratingAverage?: number | null;
  commissionAgreement: CommissionAgreementSummary | null;
  stats: {
    activeListings: number;
    completedDeals: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PropertyLocation {
  lat: number | null;
  lng: number | null;
}

export interface PropertyListing {
  id: string;
  propertyCode?: string;
  title: string;
  description: string;
  purpose: PropertyPurpose;
  propertyType: PropertyType;
  district: string;
  addressDetails: string;
  location: PropertyLocation;
  priceIqd: number;
  isNegotiable?: boolean;
  currency: "IQD";
  areaSqm: number;
  bedrooms: number | null;
  bathrooms: number | null;
  livingRooms: number | null;
  floors: number | null;
  frontageMeters: number | null;
  deedType: string;
  features: string[];
  ownerUid: string;
  ownerRole: Extract<UserRole, "owner" | "office" | "super_admin">;
  officeId: string | null;
  officeName: string | null;
  managedByAdmin: boolean;
  packageCode: PackageCode;
  packageFeeIqd: number;
  paymentStatus: PaymentStatus;
  moderationStatus: ModerationStatus;
  moderationNotes: string | null;
  availabilityStatus: AvailabilityStatus;
  isFeatured: boolean;
  viewsCount: number;
  favoritesCount: number;
  coverImageUrl: string | null;
  lastAvailabilityConfirmedAt: string | null;
  nextAvailabilityReminderAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PropertyImageRecord {
  id: string;
  propertyId: string;
  ownerUid: string;
  publicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  order: number;
  isCover: boolean;
  caption: string;
  createdAt: string;
}

export interface PropertyRequest {
  id: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  purpose: PropertyPurpose;
  propertyType: PropertyType;
  preferredDistricts: string[];
  minBudgetIqd: number | null;
  maxBudgetIqd: number | null;
  minAreaSqm: number | null;
  bedrooms: number | null;
  notes: string;
  status: "open" | "matched" | "closed";
  matchedPropertyIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  propertyId: string | null;
  propertyTitle: string | null;
  participantUids: string[];
  customerUid: string;
  handlerUid: string;
  handlerType: "admin" | "office";
  officeId: string | null;
  lastMessageText: string;
  lastMessageAt: string;
  lastSenderUid?: string | null;
  unreadCounts?: Record<string, number>;
  activeViewers?: Record<string, string>;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  participantUids: string[];
  senderUid: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
}

export interface ViewingAppointment {
  id: string;
  propertyId: string;
  propertyTitle: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  handlerType: "admin" | "office";
  handlerUid: string;
  officeId: string | null;
  preferredDate: string;
  preferredSlot: string;
  confirmedDateTime: string | null;
  notes: string;
  status: "requested" | "confirmed" | "completed" | "cancelled";
  createdAt: string;
  updatedAt: string;
}

export interface PhotographyBooking {
  id: string;
  propertyId: string | null;
  requesterUid: string;
  requesterRole: Extract<UserRole, "owner" | "office" | "super_admin">;
  district: string;
  addressDetails: string;
  preferredDate: string;
  packageFeeIqd: number;
  paymentStatus: PaymentStatus;
  status: "requested" | "scheduled" | "completed" | "cancelled";
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  payerUid: string;
  payerRole: UserRole;
  targetType: "listing_package" | "photography" | "featured_boost" | "commission";
  targetId: string;
  packageCode: PackageCode | null;
  amountIqd: number;
  currency: "IQD";
  method: "manual_cash" | "manual_transfer" | "electronic_pending";
  gatewayProvider: string | null;
  referenceNumber: string;
  receiptImageUrl: string | null;
  status: Exclude<PaymentStatus, "unpaid">;
  verifiedByAdminUid: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionRecord {
  id: string;
  officeId: string;
  officeOwnerUid: string;
  officeName: string;
  propertyId: string | null;
  dealType: PropertyPurpose;
  agreementType: "percentage" | "fixed";
  ratePercent: number | null;
  fixedAmountIqd: number | null;
  dealValueIqd: number | null;
  commissionAmountIqd: number;
  status: "agreement_active" | "pending_settlement" | "settled" | "disputed";
  notes: string;
  createdByAdminUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  eventType: NotificationEventType;
  title: string;
  body: string;
  imageUrl?: string | null;
  link: string;
  dedupeKey: string;
  isRead: boolean;
  fcmSent: boolean;
  fcmMessageId: string | null;
  createdAt: string;
  readAt: string | null;
}

export type PromoTargetAudience = "all" | "customer" | "owner" | "office";

export type PromoCampaignStatus =
  | "scheduled"
  | "sending"
  | "sent"
  | "failed"
  | "cancelled";

export interface PromoCampaign {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  link: string;
  targetAudience: PromoTargetAudience;
  status: PromoCampaignStatus;
  scheduledAt: string | null;
  sentAt: string | null;
  targetedCount: number;
  inAppSentCount: number;
  pushSuccessCount: number;
  pushFailureCount: number;
  invalidTokensRemoved: number;
  errorSummary: string | null;
  createdByAdminUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdPackageConfig {
  code: PackageCode;
  nameAr: string;
  descriptionAr: string;
  priceIqd: number;
  includesPhotography: boolean;
  isActive: boolean;
  featuresAr: string[];
}

export interface PromoBannerItem {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  link: string;
  imageUrl: string | null;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export type ContractDealType = "sale" | "rent";

export type ContractStatus = "draft" | "ready_to_print" | "printed" | "archived";

export interface ContractPartyDetails {
  name: string;
  phone: string;
  identifierNotes: string;
}

export interface OfficeContract {
  id: string;
  contractNumber: string;
  officeId: string;
  officeName: string;
  createdByUid: string;
  dealType: ContractDealType;
  status: ContractStatus;
  propertySource: "platform" | "external";
  propertyId: string | null;
  propertyCode: string | null;
  propertyTitle: string;
  propertyTypeLabel: string;
  propertyDistrict: string;
  propertyAddress: string;
  propertyAreaSqm: number | null;
  deedType: string;
  firstParty: ContractPartyDetails;
  secondParty: ContractPartyDetails;
  amountIqd: number;
  rentDuration: string;
  startDate: string;
  endDate: string;
  additionalTerms: string;
  notes: string;
  scannedCopyUrl: string | null;
  pdfTemplateStatus: "pending_legal_template" | "ready";
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface PropertyReport {
  id: string;
  propertyId: string;
  propertyCode: string | null;
  propertyTitle: string;
  reporterUid: string | null;
  reason: string;
  details: string;
  status: "open" | "reviewed" | "dismissed";
  createdAt: string;
}

export interface PlatformSettings {
  id: "platform";
  packages: AdPackageConfig[];
  paymentGateways: {
    manualEnabled: boolean;
    electronicEnabled: boolean;
    electronicProviderLabel: string | null;
  };
  availabilityReminderDays: number;
  karbalaDistricts: string[];
  promoBanners?: PromoBannerItem[];
  updatedByAdminUid: string | null;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface IntegrationReadiness {
  firebaseClient: boolean;
  firebaseAdmin: boolean;
  fcm: boolean;
  cloudinary: boolean;
}
