import type { AccountStatus, OfficeStatus, UserRole } from "@/types/domain";

export const ROLE_LABELS_AR: Record<UserRole, string> = {
  customer: "زبون",
  owner: "صاحب عقار",
  office: "مكتب عقاري",
  super_admin: "المدير العام",
};

export const ROLE_DESCRIPTIONS_AR: Record<UserRole, string> = {
  customer:
    "تصفح العقارات، احفظ المفضلة، اطلب عقاراً بمواصفاتك، راسل المكاتب أو الإدارة واحجز المعاينات.",
  owner:
    "انشر عقاراتك وتابع حالة إعلاناتك، بينما تتولى إدارة مُلك التواصل مع الزبائن وتنسيق المعاينات والصفقات.",
  office:
    "حساب معتمد للمكتب العقاري في كربلاء مع صفحة عامة ولوحة متكاملة لإدارة العقارات والمحادثات والمعاينات.",
  super_admin:
    "إدارة كاملة للمنصة، اعتماد المكاتب ومراجعة الإعلانات والمدفوعات والعمولات وسجلات التدقيق.",
};

export const ROLE_DASHBOARD_PATHS: Record<UserRole, string> = {
  customer: "/dashboard/customer",
  owner: "/dashboard/owner",
  office: "/dashboard/office",
  super_admin: "/dashboard/admin",
};

export const ACCOUNT_STATUS_LABELS_AR: Record<AccountStatus, string> = {
  active: "نشط",
  pending_approval: "بانتظار موافقة الإدارة",
  suspended: "موقوف",
};

export const OFFICE_STATUS_LABELS_AR: Record<OfficeStatus, string> = {
  pending_approval: "قيد المراجعة",
  active: "مكتب معتمد",
  suspended: "موقوف",
  rejected: "مرفوض",
};

export const REGISTERABLE_ROLES: Array<Exclude<UserRole, "super_admin">> = [
  "customer",
  "owner",
  "office",
];

export function isRegisterableRole(
  value: unknown
): value is Exclude<UserRole, "super_admin"> {
  return value === "customer" || value === "owner" || value === "office";
}

export function getDashboardPathForRole(role: UserRole): string {
  return ROLE_DASHBOARD_PATHS[role] ?? "/dashboard/customer";
}
