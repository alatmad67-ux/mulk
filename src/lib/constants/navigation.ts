export interface NavItem {
  href: string;
  label: string;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "الرئيسية" },
  { href: "/properties", label: "العقارات" },
  { href: "/offices", label: "المكاتب المعتمدة" },
  { href: "/request-property", label: "اطلب عقاراً" },
  { href: "/packages", label: "الباقات والتصوير" },
];
