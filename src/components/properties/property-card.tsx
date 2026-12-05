import Image from "next/image";
import Link from "next/link";
import {
  Bath,
  BedDouble,
  Building2,
  Eye,
  MapPin,
  Maximize2,
  Sparkles,
} from "lucide-react";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import {
  cn,
  formatAreaSqm,
  formatPriceIqd,
  getEffectivePropertyCode,
} from "@/lib/utils";
import type { PropertyListing } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { AvailabilityPill } from "@/components/ui/status-pill";
import { CardFavoriteButton } from "@/components/properties/card-favorite-button";

export function PropertyCard({
  property,
  className,
}: {
  property: PropertyListing;
  className?: string;
}) {
  const propertyCode = getEffectivePropertyCode(property);
  const href = `/p/${encodeURIComponent(propertyCode)}`;

  return (
    <Link
      href={href}
      className={cn(
        "group ios-card ios-card-interactive flex flex-col overflow-hidden rounded-3xl",
        className
      )}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-muted">
        {property.coverImageUrl ? (
          <Image
            src={property.coverImageUrl}
            alt={property.title}
            fill
            loading="lazy"
            sizes="(max-width: 768px) 85vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-navy/90 to-navy text-gold/80">
            <Building2 className="h-9 w-9" />
            <span className="text-xs font-medium text-white/75">
              {PROPERTY_TYPE_LABELS[property.propertyType]}
            </span>
          </div>
        )}

        {/* Bottom gradient for crisp overlay readability */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />

        {/* Top Badges & Quick Favorite */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <AvailabilityPill status={property.availabilityStatus} />
            <Badge
              tone={property.purpose === "sale" ? "navy" : "gold"}
              className="backdrop-blur-md bg-white/90 text-[#0B1A2E] dark:bg-[#0B1A2E]/85 dark:text-white"
            >
              {PROPERTY_PURPOSE_LABELS[property.purpose]}
            </Badge>
            {property.isFeatured ? (
              <Badge
                tone="gold"
                className="backdrop-blur-md bg-[#0B1A2E]/85 text-[#E7C675]"
              >
                <Sparkles className="h-3 w-3" />
                <span>مميز</span>
              </Badge>
            ) : null}
          </div>

          <CardFavoriteButton propertyId={property.id} />
        </div>

        {/* Bottom Property Code Pill */}
        <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2">
          <span
            className="rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-bold text-[#070E19] tabular-nums shadow-xs"
            dir="ltr"
          >
            #{propertyCode}
          </span>
          <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
            {PROPERTY_TYPE_LABELS[property.propertyType]}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div className="space-y-1">
          <h3 className="line-clamp-1 text-base font-bold text-ink group-hover:text-gold transition-colors">
            {property.title}
          </h3>

          <p className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-gold" />
            <span className="truncate">{property.district}</span>
          </p>

          <p className="pt-0.5 text-lg font-bold text-navy dark:text-gold tabular-nums">
            {formatPriceIqd(property.priceIqd)}
          </p>
        </div>

        <div className="flex items-center justify-between border-t border-line pt-2.5 text-xs text-ink-secondary">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Maximize2 className="h-3.5 w-3.5 text-ink-muted" />
              {formatAreaSqm(property.areaSqm)}
            </span>
            {property.bedrooms !== null ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <BedDouble className="h-3.5 w-3.5 text-ink-muted" />
                {property.bedrooms}
              </span>
            ) : null}
            {property.bathrooms !== null ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Bath className="h-3.5 w-3.5 text-ink-muted" />
                {property.bathrooms}
              </span>
            ) : null}
          </div>

          <span className="inline-flex items-center gap-1 text-ink-muted tabular-nums">
            <Eye className="h-3.5 w-3.5" />
            {property.viewsCount ?? 0}
          </span>
        </div>
      </div>
    </Link>
  );
}
