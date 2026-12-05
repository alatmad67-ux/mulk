"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { toSafeArabicError } from "@/lib/errors";
import { PropertyWizard } from "@/components/properties/property-wizard";
import type { UploadedCloudinaryAsset } from "@/components/ui/cloudinary-upload-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PropertyImageRecord, PropertyListing } from "@/types/domain";

function EditPropertyContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { loading, profile } = useAuth();
  const [property, setProperty] = useState<PropertyListing | null>(null);
  const [images, setImages] = useState<UploadedCloudinaryAsset[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/properties/${id}`, { cache: "no-store" });
        const text = await res.text();
        let json: {
          property?: PropertyListing;
          images?: PropertyImageRecord[];
          error?: string;
        } = {};
        try {
          json = JSON.parse(text) as typeof json;
        } catch {
          throw new Error("تعذر قراءة استجابة الخادم.");
        }
        if (!res.ok || !json.property) {
          throw new Error(json.error || "تعذر تحميل بيانات العقار.");
        }
        if (active) {
          setProperty(json.property);
          setImages(
            (json.images ?? []).map((img) => ({
              publicId: img.publicId,
              secureUrl: img.secureUrl,
              width: img.width,
              height: img.height,
              format: img.format,
              bytes: img.bytes,
            }))
          );
        }
      } catch (err) {
        if (active) {
          setError(toSafeArabicError(err, "تعذر تحميل بيانات العقار."));
        }
      } finally {
        if (active) setFetching(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading || fetching) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 pb-24">
        <div className="h-80 animate-pulse rounded-3xl bg-surface-muted" />
      </div>
    );
  }

  const canEdit =
    Boolean(profile) &&
    Boolean(property) &&
    (profile!.role === "super_admin" ||
      property!.ownerUid === profile!.uid ||
      (profile!.role === "office" &&
        Boolean(profile!.officeId) &&
        property!.officeId === profile!.officeId));

  if (!profile || error || !property || !canEdit) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 pb-24">
        <Card className="space-y-4 text-center">
          <h1 className="text-lg font-bold text-ink">
            {error ||
              (!profile
                ? "يرجى تسجيل الدخول لتعديل العقار."
                : "غير مصرح لك بتعديل هذا العقار.")}
          </h1>
          <Link href="/dashboard">
            <Button variant="secondary">العودة</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 pb-24 md:pb-14 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">تعديل العقار</h1>
        <p className="text-sm text-ink-secondary">
          {profile.role === "super_admin"
            ? "تعديل مباشر بصلاحية المدير العام."
            : "ملاحظة: تعديل إعلان منشور يعيده للمراجعة الإدارية لضمان دقة البيانات."}
        </p>
      </div>

      <PropertyWizard
        profile={profile}
        initialProperty={property}
        initialImages={images}
      />
    </div>
  );
}

export default function EditPropertyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-10 pb-24">
          <div className="h-80 animate-pulse rounded-3xl bg-surface-muted" />
        </div>
      }
    >
      <EditPropertyContent params={params} />
    </Suspense>
  );
}
