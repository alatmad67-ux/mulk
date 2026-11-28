import { cn } from "@/lib/utils";

interface MulkLogoProps {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  className?: string;
}

export function MulkLogo({
  size = "md",
  showTagline = false,
  className,
}: MulkLogoProps) {
  const iconDims =
    size === "sm"
      ? "h-8 w-8"
      : size === "lg"
        ? "h-12 w-12"
        : "h-10 w-10";

  const wordSize =
    size === "sm"
      ? "text-lg"
      : size === "lg"
        ? "text-2xl"
        : "text-xl";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 128 128"
        fill="none"
        aria-hidden="true"
        className={cn(iconDims, "shrink-0 rounded-xl shadow-sm")}
      >
        <defs>
          <linearGradient
            id="mulk-logo-navy"
            x1="16"
            y1="12"
            x2="112"
            y2="116"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#142B4F" />
            <stop offset="100%" stopColor="#091529" />
          </linearGradient>
          <linearGradient
            id="mulk-logo-gold"
            x1="36"
            y1="24"
            x2="92"
            y2="104"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#E7C675" />
            <stop offset="55%" stopColor="#C9A047" />
            <stop offset="100%" stopColor="#A67E2B" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="120" height="120" rx="30" fill="url(#mulk-logo-navy)" />
        <rect
          x="20"
          y="20"
          width="88"
          height="88"
          rx="18"
          stroke="url(#mulk-logo-gold)"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <circle cx="64" cy="29" r="3.5" fill="url(#mulk-logo-gold)" />
        <path
          d="M40 88V58L64 36L88 58V88"
          stroke="url(#mulk-logo-gold)"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M32 88H96"
          stroke="url(#mulk-logo-gold)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M64 51L72 59L64 67L56 59L64 51Z" fill="url(#mulk-logo-gold)" />
        <path
          d="M64 67V88"
          stroke="url(#mulk-logo-gold)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </svg>

      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            wordSize,
            "font-bold tracking-tight text-ink font-[family-name:var(--font-display)]"
          )}
        >
          مُلك
        </span>
        {showTagline && (
          <span className="text-[11px] font-medium text-ink-muted">
            عقارات كربلاء المقدسة
          </span>
        )}
      </span>
    </span>
  );
}
