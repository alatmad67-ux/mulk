import Image from "next/image";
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
  if (size === "lg") {
    return (
      <span
        className={cn(
          "inline-flex flex-col items-center gap-2 select-none",
          className
        )}
      >
        <Image
          src="/brand/mulk-logo.jpg"
          alt="مُلك | عقارات كربلاء المقدسة"
          width={128}
          height={128}
          priority
          className="h-28 w-28 rounded-3xl object-cover shadow-md border border-gold/30"
        />
      </span>
    );
  }

  const iconDims = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const wordSize = size === "sm" ? "text-lg" : "text-xl";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <Image
        src="/brand/mulk-logo.jpg"
        alt="مُلك"
        width={48}
        height={48}
        priority
        className={cn(
          iconDims,
          "shrink-0 rounded-xl object-cover shadow-sm border border-gold/25"
        )}
      />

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
