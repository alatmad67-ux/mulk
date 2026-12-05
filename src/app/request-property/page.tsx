"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { addDoc, collection } from "firebase/firestore";
import { CheckCircle2, ClipboardList, Loader2, LogIn } from "lucide-react";
import {
  KARBALA_DISTRICTS,
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import { toSafeArabicError } from "@/lib/errors";
import type { PropertyPurpose, PropertyType } from "@/types/domain";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

export default function RequestPropertyPage() {
  const { profile, firebaseReady } = useAuth();
  const [purpose, setPurpose] = useState<PropertyPurpose>("sale");
  const [propertyType, setPropertyType] = useState<PropertyType>("house");
  const [district, setDistrict] = useState<string>(KARBALA_DISTRICTS[0]);
  const [minBudget, setMinBudget] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [minArea, setMinArea] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmittedId(null);

    if (!profile) {
      setError("يرجى تسجيل الدخول لإرسال طلب عقار ومتابعة المطابقات.");
      return;
    }

    const db = getFirebaseDb();
    if (!db || !firebaseReady) {
      setError("الخدمة غير متاحة مؤقتاً، يرجى المحاولة بعد قليل.");
      return;
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const docRef = await addDoc(collection(db, COLLECTIONS.PROPERTY_REQUESTS), {
        customerUid: profile.uid,
        customerName: profile.displayName,
        customerPhone: (phone || profile.phone || "").trim(),
        purpose,
        propertyType,
        preferredDistricts: [district],
        minBudgetIqd: minBudget ? Number(minBudget) : null,
        maxBudgetIqd: maxBudget ? Number(maxBudget) : null,
        minAreaSqm: minArea ? Number(minArea) : null,
        bedrooms: bedrooms ? Number(bedrooms) : null,
        notes: notes.trim(),
        status: "open",
        matchedPropertyIds: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      setSubmittedId(docRef.id);
      setNotes("");
    } catch (err) {
      setError(
        toSafeArabicError(
          err,
          "تعذر إرسال الطلب حالياً، يرجى التحقق من اتصالك والمحاولة مجدداً."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-14">
      <div className="space-y-2">
        <Badge tone="gold">
          <ClipboardList className="h-3.5 w-3.5" />
          <span>خدمة اطلب عقاراً</span>
        </Badge>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">
          اطلب عقاراً في كربلاء المقدسة
        </h1>
        <p className="text-sm text-ink-secondary">
          حدّد المنطقة والميزانية والمواصفات المطلوبة للشراء أو الإيجار، وسننبهك
          تلقائياً عند نشر عقار يطابق طلبك.
        </p>
      </div>

      {!profile ? (
        <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink">
              سجّل دخولك لحفظ طلبك العقاري
            </h2>
            <p className="text-xs text-ink-secondary">
              تستطيع كزائر تصفح العقارات بحرية، ويتطلب تسجيل طلب عقاري حساباً
              لربط التنبيهات والمطابقات بك.
            </p>
          </div>
          <Link href="/auth/login">
            <Button variant="primary" size="sm">
              <LogIn className="h-4 w-4" />
              <span>تسجيل الدخول</span>
            </Button>
          </Link>
        </Card>
      ) : null}

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                نوع الطلب
              </label>
              <Select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as PropertyPurpose)}
              >
                {Object.entries(PROPERTY_PURPOSE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                نوع العقار
              </label>
              <Select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as PropertyType)}
              >
                {Object.entries(PROPERTY_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                الحي أو المنطقة المفضلة
              </label>
              <Select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              >
                {KARBALA_DISTRICTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                رقم الهاتف للتواصل (اختياري — بدون OTP)
              </label>
              <Input
                type="tel"
                dir="ltr"
                placeholder="077XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                الحد الأدنى للميزانية (د.ع)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="مثال: 100000000"
                value={minBudget}
                onChange={(e) => setMinBudget(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                الحد الأعلى للميزانية (د.ع)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="مثال: 250000000"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                أقل مساحة مطلوبة (م²)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="مثال: 200"
                value={minArea}
                onChange={(e) => setMinArea(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                عدد غرف النوم المطلوب
              </label>
              <Input
                type="number"
                min={0}
                placeholder="مثال: 3"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
              ملاحظات وتفاصيل إضافية
            </label>
            <Textarea
              placeholder="مثال: قريب من شارع رئيسي أو خدمات، واجهة لا تقل عن 10 متر..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error ? (
            <p className="rounded-2xl bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </p>
          ) : null}

          {submittedId ? (
            <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                تم تسجيل طلبك العقاري بنجاح (رقم المرجع: {submittedId}). يمكنك
                متابعته من لوحة الزبون.
              </span>
            </div>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            disabled={submitting || !profile}
            className="w-full sm:w-auto"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري حفظ الطلب...</span>
              </>
            ) : (
              <span>إرسال الطلب العقاري</span>
            )}
          </Button>
        </form>
      </Card>
    </div>
  );
}
