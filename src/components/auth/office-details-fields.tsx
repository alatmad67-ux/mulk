"use client";

import { useState } from "react";
import Image from "next/image";
import { Building2, LocateFixed, Loader2 } from "lucide-react";
import { KARBALA_DISTRICTS } from "@/lib/constants/karbala";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import {
  CloudinaryUploadField,
  type UploadedCloudinaryAsset,
} from "@/components/ui/cloudinary-upload-field";

export interface OfficeFormValues {
  name: string;
  responsibleName: string;
  phone: string;
  whatsapp: string;
  governorate: string;
  district: string;
  address: string;
  licenseNumber: string;
  establishedYear: string;
  bio: string;
  logoUrl: string | null;
  coverUrl: string | null;
  lat: number | null;
  lng: number | null;
}

export function createInitialOfficeFormValues(): OfficeFormValues {
  return {
    name: "",
    responsibleName: "",
    phone: "",
    whatsapp: "",
    governorate: "كربلاء المقدسة",
    district: KARBALA_DISTRICTS[0],
    address: "",
    licenseNumber: "",
    establishedYear: "",
    bio: "",
    logoUrl: null,
    coverUrl: null,
    lat: null,
    lng: null,
  };
}

interface OfficeDetailsFieldsProps {
  value: OfficeFormValues;
  onChange: (next: OfficeFormValues) => void;
  allowMediaUpload?: boolean;
}

export function OfficeDetailsFields({
  value,
  onChange,
  allowMediaUpload = true,
}: OfficeDetailsFieldsProps) {
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  function setField<K extends keyof OfficeFormValues>(
    key: K,
    fieldVal: OfficeFormValues[K]
  ) {
    onChange({ ...value, [key]: fieldVal });
  }

  function handleDetectLocation() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoNotice("تحديد الموقع الجغرافي غير مدعوم في هذا المتصفح، يمكنك إدخال العنوان يدوياً.");
      return;
    }

    setLocating(true);
    setGeoNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          ...value,
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setGeoNotice("تم التقاط إحداثيات المكتب بنجاح.");
        setLocating(false);
      },
      () => {
        setGeoNotice(
          "لم يتم منح إذن الموقع، ولا مشكلة — يمكنك إكمال التسجيل بالعنوان اليدوي."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-gold/25 bg-gold-soft/25 p-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-gold" />
          <h2 className="text-sm font-bold text-ink">
            بيانات المكتب العقاري (حساب واحد لكل مكتب)
          </h2>
        </div>
        <p className="text-xs text-ink-secondary leading-relaxed">
          يبقى المكتب قيد المراجعة حتى موافقة المدير العام، ولا يظهر في الدليل العام قبل
          الاعتماد.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            اسم المكتب العقاري *
          </label>
          <Input
            type="text"
            required
            placeholder="مثال: مكتب أعيان كربلاء للعقارات"
            value={value.name}
            onChange={(e) => setField("name", e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            اسم المسؤول عن المكتب *
          </label>
          <Input
            type="text"
            required
            placeholder="مثال: علي حسين الكربلائي"
            value={value.responsibleName}
            onChange={(e) => setField("responsibleName", e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            رقم هاتف المكتب *
          </label>
          <Input
            type="tel"
            required
            dir="ltr"
            placeholder="077XXXXXXXX"
            value={value.phone}
            onChange={(e) => setField("phone", e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            رقم واتساب المكتب (اختياري)
          </label>
          <Input
            type="tel"
            dir="ltr"
            placeholder="077XXXXXXXX"
            value={value.whatsapp}
            onChange={(e) => setField("whatsapp", e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            المحافظة
          </label>
          <Input
            type="text"
            value={value.governorate}
            onChange={(e) => setField("governorate", e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            المنطقة / الحي *
          </label>
          <Select
            value={value.district}
            onChange={(e) => setField("district", e.target.value)}
          >
            {KARBALA_DISTRICTS.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
            العنوان التفصيلي *
          </label>
          <Input
            type="text"
            required
            placeholder="الشارع الرئيسي / قرب..."
            value={value.address}
            onChange={(e) => setField("address", e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
              رقم الإجازة (اختياري)
            </label>
            <Input
              type="text"
              dir="ltr"
              placeholder="KRB-XXXX"
              value={value.licenseNumber}
              onChange={(e) => setField("licenseNumber", e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
              سنة التأسيس
            </label>
            <Input
              type="number"
              dir="ltr"
              min={1950}
              max={new Date().getFullYear()}
              placeholder="2018"
              value={value.establishedYear}
              onChange={(e) => setField("establishedYear", e.target.value)}
            />
          </div>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
          نبذة تعريفية عن المكتب
        </label>
        <Textarea
          placeholder="خبرة المكتب ومجالات العمل في كربلاء المقدسة..."
          value={value.bio}
          onChange={(e) => setField("bio", e.target.value)}
        />
      </div>

      {/* Optional GPS Map Coordinates */}
      <div className="rounded-2xl border border-line bg-surface p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs">
            <p className="font-semibold text-ink">تحديد الموقع على الخريطة (اختياري)</p>
            <p className="text-ink-muted">
              رفض الإذن لا يمنع التسجيل، ويمكنك تعديل الموقع لاحقاً.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={locating}
            onClick={handleDetectLocation}
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-gold" />
            )}
            <span>تحديد موقعي الحالي</span>
          </Button>
        </div>

        {value.lat && value.lng ? (
          <p className="text-[11px] text-emerald-700 dark:text-emerald-300" dir="ltr">
            الإحداثيات المحفوظة: {value.lat}, {value.lng}
          </p>
        ) : null}
        {geoNotice ? <p className="text-[11px] text-ink-secondary">{geoNotice}</p> : null}
      </div>

      {/* Optional Media Upload (Logo & Cover) */}
      {allowMediaUpload ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-2xl border border-line bg-surface p-3">
            <CloudinaryUploadField
              purpose="office_logo"
              label="شعار المكتب (اختياري)"
              multiple={false}
              maxFiles={1}
              onUploaded={(asset: UploadedCloudinaryAsset) =>
                setField("logoUrl", asset.secureUrl)
              }
            />
            {value.logoUrl ? (
              <div className="flex items-center gap-2 pt-1">
                <div className="relative h-12 w-12 overflow-hidden rounded-xl border border-gold/30">
                  <Image
                    src={value.logoUrl}
                    alt="شعار المكتب"
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setField("logoUrl", null)}
                  className="text-xs text-rose-500 hover:underline cursor-pointer"
                >
                  إزالة الشعار
                </button>
              </div>
            ) : null}
          </div>

          <div className="space-y-2 rounded-2xl border border-line bg-surface p-3">
            <CloudinaryUploadField
              purpose="office_cover"
              label="صورة غلاف المكتب (اختياري)"
              multiple={false}
              maxFiles={1}
              onUploaded={(asset: UploadedCloudinaryAsset) =>
                setField("coverUrl", asset.secureUrl)
              }
            />
            {value.coverUrl ? (
              <div className="flex items-center gap-2 pt-1">
                <div className="relative h-12 w-20 overflow-hidden rounded-xl border border-gold/30">
                  <Image
                    src={value.coverUrl}
                    alt="غلاف المكتب"
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setField("coverUrl", null)}
                  className="text-xs text-rose-500 hover:underline cursor-pointer"
                >
                  إزالة الغلاف
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
