"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";

export function ThemeToggle() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"}
      title={isDark ? "الوضع الفاتح" : "الوضع الداكن"}
      className="flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-surface/80 text-ink-secondary hover:text-ink hover:border-line-strong transition-all active:scale-95 cursor-pointer"
    >
      {isDark ? (
        <Sun className="h-[18px] w-[18px] text-gold" />
      ) : (
        <Moon className="h-[18px] w-[18px]" />
      )}
    </button>
  );
}
