import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  interactive = false,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  interactive?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "ios-card rounded-3xl p-5 sm:p-6",
        interactive && "ios-card-interactive",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
