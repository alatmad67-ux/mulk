"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PromoBannerItem } from "@/types/domain";

export function PromoBannerCarousel({
  banners,
}: {
  banners: PromoBannerItem[];
}) {
  const [index, setIndex] = useState(0);

  if (!banners || banners.length === 0) {
    return null;
  }

  const safeIndex = index % banners.length;
  const current = banners[safeIndex];

  const cardInner = (
    <div className="relative flex min-h-[144px] sm:min-h-[172px] w-full items-center justify-between gap-4 overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-l from-[#0B1A2E] via-[#102542] to-[#081322] p-5 sm:p-7 text-white shadow-md">
      {current.imageUrl ? (
        <>
          <Image
            src={current.imageUrl}
            alt={current.title}
            fill
            sizes="(max-width: 1024px) 100vw, 1200px"
            className="object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-[#070E19]/90 via-[#0B1A2E]/75 to-transparent" />
        </>
      ) : null}

      <div className="relative z-10 max-w-lg space-y-1.5">
        <span className="inline-block rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[10px] font-bold text-gold">
          إعلان
        </span>
        <h3 className="text-lg sm:text-xl font-bold text-gold">{current.title}</h3>
        {current.subtitle ? (
          <p className="text-xs sm:text-sm text-white/85 line-clamp-2">
            {current.subtitle}
          </p>
        ) : null}
      </div>

      {current.link ? (
        <span className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-white px-4 py-2 text-xs font-bold text-[#070E19] shadow-sm">
          <span>{current.ctaLabel || "اكتشف الآن"}</span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </span>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-2.5">
      <div className="relative">
        {current.link ? (
          <Link href={current.link} className="block">
            {cardInner}
          </Link>
        ) : (
          cardInner
        )}

        {banners.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() =>
                setIndex((i) => (i - 1 + banners.length) % banners.length)
              }
              aria-label="الإعلان السابق"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % banners.length)}
              aria-label="الإعلان التالي"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        ) : null}
      </div>

      {banners.length > 1 ? (
        <div className="flex items-center justify-center gap-1.5">
          {banners.map((b, idx) => (
            <button
              key={b.id}
              type="button"
              aria-label={`شريحة ${idx + 1}`}
              onClick={() => setIndex(idx)}
              className={cn(
                "h-1.5 rounded-full transition-all cursor-pointer",
                idx === safeIndex ? "w-6 bg-gold" : "w-2 bg-line-strong"
              )}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
