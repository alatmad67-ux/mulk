export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function formatPriceIqd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "عند الاتفاق";
  }
  return `${new Intl.NumberFormat("ar-IQ").format(amount)} د.ع`;
}

export function formatAreaSqm(area: number | null | undefined): string {
  if (area === null || area === undefined || Number.isNaN(area)) {
    return "—";
  }
  return `${new Intl.NumberFormat("ar-IQ").format(area)} م²`;
}

export function formatArabicDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-IQ", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
}

export function slugifyOfficeName(name: string, suffix: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const shortSuffix = suffix.slice(0, 6).toLowerCase();
  return cleaned ? `${cleaned}-${shortSuffix}` : `office-${shortSuffix}`;
}

export function normalizeOfficeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function generatePropertyCode(seed?: string): string {
  if (seed) {
    return `MLK-${seed.replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase()}`;
  }
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MLK-${code}`;
}

export function getEffectivePropertyCode(property: {
  id: string;
  propertyCode?: string | null;
}): string {
  if (property.propertyCode && property.propertyCode.trim()) {
    return property.propertyCode.trim().toUpperCase();
  }
  return `MLK-${property.id.slice(0, 6).toUpperCase()}`;
}

export function generateContractNumber(): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 5; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `CNT-${ym}-${suffix}`;
}
