"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import type { PropertyListing } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { PropertyCard } from "@/components/properties/property-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function CustomerFavoritesPage() {
  const { profile, loading: authLoading } = useAuth();
  const [properties, setProperties] = useState<PropertyListing[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);

  const loading = Boolean(profile && loadedUid !== profile.uid);

  useEffect(() => {
    if (authLoading || !profile) return;
    let active = true;
    fetch("/api/favorites", { cache: "no-store" })
      .then((res) => res.json() as Promise<{ propertyIds?: string[] }>)
      .then(async (json) => {
        const ids = json.propertyIds ?? [];
        const loaded = await Promise.all(
          ids.slice(0, 30).map(async (id) => {
            const r = await fetch(`/api/properties/${id}`);
            if (!r.ok) return null;
            const d = (await r.json()) as { property?: PropertyListing };
            return d.property ?? null;
          })
        );
        if (active) {
          setProperties(loaded.filter((p): p is PropertyListing => Boolean(p)));
        }
      })
      .finally(() => {
        if (active) setLoadedUid(profile.uid);
      });
    return () => {
      active = false;
    };
  }, [authLoading, profile]);

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 pb-24 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 pb-24 md:pb-14 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">العقارات المحفوظة</h1>
          <p className="text-xs text-ink-secondary">قائمة العقارات المفضلة لديك</p>
        </div>
        <Link href="/properties">
          <Button variant="secondary" size="sm">
            تصفح المزيد
          </Button>
        </Link>
      </div>

      {!profile ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="سجّل الدخول لعرض المفضلة"
          description="احفظ العقارات التي تعجبك للعودة إليها بسهولة."
          action={
            <Link href="/auth/login">
              <Button variant="primary">تسجيل الدخول</Button>
            </Link>
          }
        />
      ) : properties.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="المفضلة فارغة حالياً"
          description="اضغط على أيقونة القلب داخل صفحة أي عقار لحفظه هنا."
          action={
            <Link href="/properties">
              <Button variant="primary">استكشف عقارات كربلاء</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}
    </div>
  );
}
