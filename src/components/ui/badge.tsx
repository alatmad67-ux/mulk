import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BadgeProps {
  tone?: "neutral" | "navy" | "gold" | "success" | "warning" | "danger";
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<BadgeProps["tone"]>, string> = {
  neutral: "bg-surface-muted text-ink-secondary border-line",
  navy: "bg-navy/10 text-navy border-navy/15 dark:bg-navy/40 dark:text-sky-200 dark:border-sky-400/20",
  gold: "bg-gold-soft text-gold border-gold/25",
  success:
    "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300",
  warning:
    "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300",
  danger:
    "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
