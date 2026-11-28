import type { AdPackageConfig, PlatformSettings } from "@/types/domain";
import { KARBALA_DISTRICTS } from "./karbala";

export const DEFAULT_AD_PACKAGES: AdPackageConfig[] = [
  {
    code: "basic_listing",
    nameAr: "باقة الإعلان القياسية",
    descriptionAr:
      "نشر إعلانك العقاري بعد المراجعة الإدارية مع متابعة توفر العقار حتى البيع أو الإيجار.",
    priceIqd: 10000,
    includesPhotography: false,
    isActive: true,
    featuresAr: [
      "مراجعة واعتماد الإعلان من إدارة مُلك",
      "عرض في نتائج البحث وتصفح كربلاء المقدسة",
      "بقاء الإعلان فعالاً حتى البيع أو الإيجار",
      "تذكير دوري لتأكيد توفر العقار",
    ],
  },
  {
    code: "listing_with_photo",
    nameAr: "باقة الإعلان + التصوير الاحترافي",
    descriptionAr:
      "أفضل عرض للعقار عبر جلسة تصوير احترافية في كربلاء مع نشر ومراجعة أولوية.",
    priceIqd: 25000,
    includesPhotography: true,
    isActive: true,
    featuresAr: [
      "جميع مزايا باقة الإعلان القياسية",
      "حجز جلسة تصوير احترافي للعقار داخل كربلاء",
      "تحسين ورفع الصور بأعلى جودة عبر Cloudinary",
      "أولوية في المراجعة والتجهيز للنشر",
    ],
  },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: "platform",
  packages: DEFAULT_AD_PACKAGES,
  paymentGateways: {
    manualEnabled: true,
    electronicEnabled: false,
    electronicProviderLabel: null,
  },
  availabilityReminderDays: 30,
  karbalaDistricts: [...KARBALA_DISTRICTS],
  updatedByAdminUid: null,
  updatedAt: "",
};
