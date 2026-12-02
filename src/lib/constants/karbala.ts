import type { PropertyPurpose, PropertyType } from "@/types/domain";

export const KARBALA_DISTRICTS: readonly string[] = [
  "حي الحسين",
  "حي العباس",
  "حي المعلمين",
  "حي النصر",
  "حي الإسكان",
  "حي الموظفين",
  "حي الحر",
  "حي الغدير",
  "حي السلام",
  "حي الرسالة",
  "حي الأسرة",
  "حي التحدي",
  "حي الإطارات",
  "حي الجمعية",
  "حي البلدية",
  "حي رمضان",
  "حي التعاون",
  "حي النقيب",
  "حي العامل",
  "باب بغداد",
  "باب طويريج",
  "المركز القديم",
  "طريق النجف",
  "طريق بغداد",
  "قضاء الهندية",
  "قضاء عين التمر",
  "ناحية الحسينية",
] as const;

export const PROPERTY_PURPOSE_LABELS: Record<PropertyPurpose, string> = {
  sale: "للبيع",
  rent: "للإيجار",
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  house: "دار سكنية",
  apartment: "شقة",
  villa: "فيلا",
  land: "أرض",
  commercial: "محل / تجاري",
  building: "عمارة / بناية",
  farm: "مزرعة / بستان",
};

export const KARBALA_DEED_TYPES: readonly string[] = [
  "طابو صرف (ملك صرف)",
  "طابو زراعي / إقرار",
  "سند تمليك سكني",
  "عقد إيجار موثق",
] as const;

export const KARBALA_PROPERTY_FEATURES: readonly string[] = [
  "ركن / ناصية",
  "واجهة حديثة",
  "حديقة",
  "كراج سيارات",
  "تكييف مركزي / سبالت",
  "قريب من العتبات",
  "شارع تجاري",
  "بناء حديث",
  "منظومة طاقة شمسية",
  "مصعد",
] as const;

export const AVAILABILITY_LABELS_AR: Record<
  "available" | "reserved" | "sold" | "rented" | "archived",
  string
> = {
  available: "متاح",
  reserved: "محجوز",
  sold: "مباع",
  rented: "مؤجر",
  archived: "مؤرشف",
};
