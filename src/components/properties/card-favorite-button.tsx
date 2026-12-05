"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";

export function CardFavoriteButton({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const { profile } = useAuth();
  const [favorited, setFavorited] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleToggle(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();

    if (!profile) {
      router.push("/auth/login");
      return;
    }

    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId }),
      });
      if (res.ok) {
        const json = (await res.json()) as { favorited?: boolean };
        setFavorited(Boolean(json.favorited));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={favorited ? "إزالة من المفضلة" : "حفظ في المفضلة"}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
        favorited
          ? "bg-rose-500 text-white"
          : "bg-black/45 text-white hover:bg-black/70"
      )}
    >
      <Heart className={cn("h-4 w-4", favorited && "fill-current")} />
    </button>
  );
}
