"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Bell, LayoutDashboard, LogIn, UserCircle2 } from "lucide-react";
import { PRIMARY_NAV_ITEMS } from "@/lib/constants/navigation";
import { getDashboardPathForRole, ROLE_LABELS_AR } from "@/lib/auth/roles";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";
import { MulkLogo } from "@/components/brand/mulk-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export function SiteHeader() {
  const pathname = usePathname();
  const { profile, needsOnboarding, loading } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!profile) return;
    let active = true;

    fetch("/api/notifications", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { unreadCount?: number } | null) => {
        if (active && typeof data?.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      })
      .catch(() => {});

    const db = getFirebaseDb();
    if (!db) {
      return () => {
        active = false;
      };
    }

    const q = query(
      collection(db, COLLECTIONS.NOTIFICATIONS),
      where("recipientUid", "==", profile.uid)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!active) return;
        const unread = snap.docs.filter((d) => !d.data().isRead).length;
        setUnreadCount(unread);
      },
      () => {}
    );

    return () => {
      active = false;
      unsub();
    };
  }, [profile]);

  const effectiveUnread = profile ? unreadCount : 0;
  const dashboardHref = profile ? getDashboardPathForRole(profile.role) : "/dashboard";

  return (
    <header className="sticky top-0 z-40 border-b border-line ios-glass">
      <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0 focus:outline-none">
          <MulkLogo size="sm" showTagline />
        </Link>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-1 rounded-2xl bg-surface-muted/70 p-1 border border-line"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-xl px-3.5 py-1.5 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          <Link
            href="/notifications"
            aria-label="الإشعارات"
            className={cn(
              "relative flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-surface/80 text-ink-secondary hover:text-ink hover:border-line-strong transition-all",
              pathname.startsWith("/notifications") && "border-gold/50 text-gold"
            )}
          >
            <Bell className="h-[18px] w-[18px]" />
            {effectiveUnread > 0 ? (
              <span className="absolute -top-1 -left-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-[#070E19] tabular-nums shadow-xs">
                {effectiveUnread > 99 ? "99+" : effectiveUnread}
              </span>
            ) : null}
          </Link>

          {loading ? (
            <div className="h-10 w-24 animate-pulse rounded-2xl bg-surface-muted" />
          ) : profile ? (
            <div className="flex items-center gap-2">
              <Link
                href={dashboardHref}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-2xl bg-navy px-3.5 text-xs sm:text-sm font-semibold text-white hover:bg-navy-elevated transition-all dark:bg-gold dark:text-[#070E19]",
                  pathname.startsWith("/dashboard") && "ring-2 ring-gold/40"
                )}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span className="hidden sm:inline">لوحة التحكم</span>
                <span className="rounded-lg bg-white/15 px-1.5 py-0.5 text-[10px] font-medium dark:bg-black/15">
                  {ROLE_LABELS_AR[profile.role]}
                </span>
              </Link>
              <Link
                href="/profile"
                aria-label="الملف الشخصي"
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-surface/80 text-ink-secondary hover:text-ink transition-all"
              >
                <UserCircle2 className="h-5 w-5" />
              </Link>
            </div>
          ) : needsOnboarding ? (
            <Link
              href="/auth/complete-profile"
              className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-2xl bg-gold px-3.5 text-xs sm:text-sm font-bold text-[#070E19] hover:opacity-95 transition-all"
            >
              <span>إكمال التسجيل</span>
            </Link>
          ) : (
            <Link
              href="/auth/login"
              className="inline-flex h-9 sm:h-10 items-center gap-2 rounded-2xl bg-navy px-3.5 sm:px-4 text-xs sm:text-sm font-semibold text-white hover:bg-navy-elevated transition-all dark:bg-gold dark:text-[#070E19]"
            >
              <LogIn className="h-4 w-4" />
              <span>دخول</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
