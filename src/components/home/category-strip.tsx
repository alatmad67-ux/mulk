import Link from "next/link";
import {
  Building,
  Building2,
  Castle,
  Home,
  Landmark,
  LayoutGrid,
  Store,
  Trees,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PropertyType } from "@/types/domain";

const CATEGORY_ITEMS: Array<{
  key: "all" | PropertyType;
  label: string;
  href: string;
  icon: typeof Home;
}> = [
  { key: "all", label: "الكل", href: "/properties", icon: LayoutGrid },
  { key: "house", label: "بيت", href: "/properties?type=house", icon: Home },
  {
    key: "apartment",
    label: "شقة",
    href: "/properties?type=apartment",
    icon: Building2,
  },
  { key: "land", label: "أرض", href: "/properties?type=land", icon: Landmark },
  {
    key: "commercial",
    label: "محل",
    href: "/properties?type=commercial",
    icon: Store,
  },
  {
    key: "building",
    label: "عمارة",
    href: "/properties?type=building",
    icon: Building,
  },
  { key: "villa", label: "فيلا", href: "/properties?type=villa", icon: Castle },
  {
    key: "farm",
    label: "مزرعة / بستان",
    href: "/properties?type=farm",
    icon: Trees,
  },
];

export function CategoryStrip({
  activeType = "all",
}: {
  activeType?: "all" | PropertyType;
}) {
  return (
    <div
      aria-label="تصنيفات العقارات"
      className="flex items-stretch gap-2.5 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar snap-x"
    >
      {CATEGORY_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeType === item.key;

        return (
          <Link
            key={item.key}
            href={item.href}
            className={cn(
              "snap-start flex min-w-[78px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-center transition-all",
              isActive
                ? "border-gold bg-[#0B1A2E] text-white shadow-sm ring-1 ring-gold/40"
                : "border-line bg-[#0B1A2E]/90 text-white/90 hover:border-gold/50 dark:bg-surface"
            )}
          >
            <span
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full transition-colors",
                isActive
                  ? "bg-gold text-[#070E19]"
                  : "bg-white/10 text-gold"
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span
              className={cn(
                "whitespace-nowrap text-[11px] font-semibold",
                isActive ? "text-gold" : "text-white/90"
              )}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
