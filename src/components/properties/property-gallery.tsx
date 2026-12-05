"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

interface PropertyGalleryProps {
  title: string;
  images: string[];
}

export function PropertyGallery({ title, images }: PropertyGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);
  const pushedHistoryRef = useRef(false);

  const total = images.length;
  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;

  const openAt = useCallback(
    (index: number) => {
      if (
        !lightboxOpen &&
        typeof window !== "undefined" &&
        !pushedHistoryRef.current
      ) {
        const currentState =
          typeof window.history.state === "object" && window.history.state !== null
            ? (window.history.state as Record<string, unknown>)
            : {};
        if (!currentState.mulkGalleryLightbox) {
          window.history.pushState(
            { ...currentState, mulkGalleryLightbox: true },
            "",
            window.location.href
          );
          pushedHistoryRef.current = true;
        }
      }
      setActiveIndex(index);
      setZoomed(false);
      setLightboxOpen(true);
    },
    [lightboxOpen]
  );

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    setZoomed(false);
    if (pushedHistoryRef.current && typeof window !== "undefined") {
      pushedHistoryRef.current = false;
      window.history.back();
    }
  }, []);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setZoomed(false);
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setZoomed(false);
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  useEffect(() => {
    if (!lightboxOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") goNext();
      else if (e.key === "ArrowRight") goPrev();
    }

    function onPopState() {
      pushedHistoryRef.current = false;
      setLightboxOpen(false);
      setZoomed(false);
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", onPopState);
    };
  }, [lightboxOpen, closeLightbox, goNext, goPrev]);

  function markBroken(url: string) {
    setBrokenUrls((prev) => ({ ...prev, [url]: true }));
  }

  return (
    <>
      <Card className="overflow-hidden p-0">
        <div
          role={total > 0 ? "button" : undefined}
          tabIndex={total > 0 ? 0 : undefined}
          onClick={() => total > 0 && openAt(safeIndex)}
          onKeyDown={(e) => {
            if (total > 0 && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              openAt(safeIndex);
            }
          }}
          className={cn(
            "group relative aspect-[16/10] w-full bg-surface-muted",
            total > 0 && "cursor-pointer"
          )}
        >
          {images[safeIndex] && !brokenUrls[images[safeIndex]] ? (
            <>
              <Image
                src={images[safeIndex]}
                alt={title}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                onError={() => markBroken(images[safeIndex])}
              />
              <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-navy/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md">
                <Expand className="h-3.5 w-3.5 text-gold" />
                <span>
                  {total > 1 ? `عرض المعرض (${safeIndex + 1} / ${total})` : "تكبير الصورة"}
                </span>
              </div>
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-navy text-gold">
              <Building2 className="h-12 w-12" />
              <span className="text-sm text-white/80">
                {total > 0 ? "تعذر تحميل الصورة" : "لم تُرفع صور لهذا العقار بعد"}
              </span>
            </div>
          )}
        </div>

        {total > 1 ? (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 p-3">
            {images.map((url, idx) => (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => openAt(idx)}
                className={cn(
                  "relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-muted border transition-all cursor-pointer",
                  idx === safeIndex
                    ? "border-gold ring-2 ring-gold/40"
                    : "border-transparent hover:border-gold/50"
                )}
              >
                {!brokenUrls[url] ? (
                  <Image
                    src={url}
                    alt={`${title} - صورة ${idx + 1}`}
                    fill
                    sizes="140px"
                    className="object-cover"
                    onError={() => markBroken(url)}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-muted">
                    <Building2 className="h-5 w-5" />
                  </div>
                )}
              </button>
            ))}
          </div>
        ) : null}
      </Card>

      {lightboxOpen && total > 0 ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`معرض صور ${title}`}
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white select-none"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(delta) < 40) return;
            if (delta > 0) goPrev();
            else goNext();
          }}
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tabular-nums">
                {safeIndex + 1} / {total}
              </span>
              <span className="hidden sm:inline text-sm text-white/80 truncate max-w-md">
                {title}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                aria-label={zoomed ? "تصغير" : "تكبير"}
              >
                {zoomed ? (
                  <ZoomOut className="h-4 w-4" />
                ) : (
                  <ZoomIn className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={closeLightbox}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                aria-label="إغلاق المعرض"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Main Image Stage */}
          <div
            className="relative flex-1 flex items-center justify-center overflow-auto p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeLightbox();
              }
            }}
          >
            {total > 1 ? (
              <button
                type="button"
                onClick={goPrev}
                className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
                aria-label="الصورة السابقة"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            ) : null}

            <div
              className={cn(
                "relative flex items-center justify-center transition-transform duration-300",
                zoomed ? "scale-150 cursor-zoom-out" : "cursor-zoom-in"
              )}
              onClick={() => setZoomed((z) => !z)}
            >
              {!brokenUrls[images[safeIndex]] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={images[safeIndex]}
                  alt={`${title} - صورة ${safeIndex + 1}`}
                  className="max-h-[78vh] max-w-[92vw] rounded-xl object-contain"
                  onError={() => markBroken(images[safeIndex])}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-white/70">
                  <Building2 className="h-12 w-12 text-gold" />
                  <p className="text-sm">تعذر تحميل هذه الصورة</p>
                </div>
              )}
            </div>

            {total > 1 ? (
              <button
                type="button"
                onClick={goNext}
                className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
                aria-label="الصورة التالية"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            ) : null}
          </div>

          {/* Bottom Thumbnails */}
          {total > 1 ? (
            <div className="flex items-center justify-center gap-2 overflow-x-auto px-4 py-3 border-t border-white/10">
              {images.map((url, idx) => (
                <button
                  key={`lb-${url}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    setZoomed(false);
                  }}
                  className={cn(
                    "relative h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all cursor-pointer",
                    idx === safeIndex
                      ? "border-gold scale-105"
                      : "border-transparent opacity-60 hover:opacity-100"
                  )}
                >
                  {!brokenUrls[url] ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={url}
                      alt={`مصغرة ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                      onError={() => markBroken(url)}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-white/10">
                      <Building2 className="h-4 w-4" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
