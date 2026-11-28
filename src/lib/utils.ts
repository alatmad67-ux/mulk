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
