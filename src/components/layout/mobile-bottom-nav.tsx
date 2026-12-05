"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Home,
  LogIn,
  MessageSquare,
  PlusCircle,
  UserCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { profile, needsOnboarding } = useAuth();

  const items = [
    { href: "/", label: "الرئيسية", icon: Home, accent: false },
    { href: "/properties", label: "العقارات", icon: Building2, accent: false },
    { href: "/properties/new", label: "إضافة", icon: PlusCircle, accent: true },
    {
      href: "/conversations",
      label: "المحادثات",
      icon: MessageSquare,
      accent: false,
    },
    profile
      ? {
          href: "/profile",
          label: "حسابي",
          icon: UserCircle2,
          accent: false,
        }
      : needsOnboarding
        ? {
            href: "/auth/complete-profile",
            label: "إكمال التسجيل",
            icon: UserCircle2,
            accent: false,
          }
        : { href: "/auth/login", label: "دخول", icon: LogIn, accent: false },
  ];

  return (
    <nav
      aria-label="شريط التنقل السفلي"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line ios-glass pb-safe md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-2 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : item.href === "/properties"
                ? pathname === "/properties" ||
                  (pathname.startsWith("/properties/") &&
                    pathname !== "/properties/new")
                : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[11px] font-medium transition-all",
                active ? "text-gold" : "text-ink-muted hover:text-ink"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                  item.accent
                    ? "bg-navy text-gold shadow-xs dark:bg-gold dark:text-[#070E19]"
                    : active && "bg-gold-soft"
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
