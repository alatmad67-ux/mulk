"use client";

import { Compass } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";

export function HomeGreeting() {
  const { profile } = useAuth();

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="space-y-0.5">
        <p className="text-xs font-medium text-ink-muted">
          {profile ? `مرحباً بك، ${profile.displayName}` : "مرحباً بك في مُلك"}
        </p>
        <h1 className="text-lg sm:text-2xl font-bold text-ink leading-tight">
          عقارات كربلاء المقدسة الموثوقة
        </h1>
      </div>

      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gold/30 bg-gold-soft px-2.5 py-1 text-[11px] font-semibold text-navy dark:text-gold">
        <Compass className="h-3 w-3 text-gold" />
        <span>كربلاء المقدسة</span>
      </span>
    </div>
  );
}
