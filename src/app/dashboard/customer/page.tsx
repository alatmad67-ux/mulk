"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import {
  CalendarClock,
  ClipboardList,
  Heart,
  MessageSquare,
  Search,
} from "lucide-react";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getFirebaseDb } from "@/lib/firebase/client";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "@/lib/constants/karbala";
import { formatArabicDate, formatPriceIqd } from "@/lib/utils";
import type { PropertyRequest, UserProfile, ViewingAppointment } from "@/types/domain";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/dashboard/role-gate";
import { FcmPermissionCard } from "@/components/notifications/fcm-permission-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

function CustomerDashboardContent({ profile }: { profile: UserProfile }) {
  const [requests, setRequests] = useState<PropertyRequest[]>([]);
  const [viewings, setViewings] = useState<ViewingAppointment[]>([]);
  const [favoritesCount, setFavoritesCount] = useState(0);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;

    const unsubFavs = onSnapshot(
      query(
        collection(db, COLLECTIONS.FAVORITES),
        where("userId", "==", profile.uid)
      ),
      (snap) => setFavoritesCount(snap.size),
      () => {}
    );

    const unsubReqs = onSnapshot(
      query(
        collection(db, COLLECTIONS.PROPERTY_REQUESTS),
        where("customerUid", "==", profile.uid),
        orderBy("createdAt", "desc")
      ),
      (snap) =>
        setRequests(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PropertyRequest)
        ),
      () => {}
    );

    const unsubViewings = onSnapshot(
      query(
        collection(db, COLLECTIONS.VIEWINGS),
        where("customerUid", "==", profile.uid),
        orderBy("createdAt", "desc")
      ),
      (snap) =>
        setViewings(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ViewingAppointment)
        ),
      () => {}
    );

    return () => {
      unsubFavs();
      unsubReqs();
      unsubViewings();
    };
  }, [profile.uid]);

  return (
    <DashboardShell
      title={`مرحباً، ${profile.displayName}`}
      subtitle="لوحة الزبون — متابعة المفضلة، طلبات العقارات، مواعيد المعاينة، والمحادثات."
      actions={
        <>
          <Link href="/properties">
            <Button variant="secondary" size="sm">
              <Search className="h-4 w-4" />
              <span>تصفح العقارات</span>
            </Button>
          </Link>
          <Link href="/request-property">
            <Button variant="primary" size="sm">
              <ClipboardList className="h-4 w-4" />
              <span>طلب عقار جديد</span>
            </Button>
          </Link>
        </>
      }
    >
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/dashboard/customer/favorites" className="block">
          <Card className="ios-card-interactive space-y-1">
            <div className="flex items-center justify-between text-ink-secondary">
              <span className="text-xs font-medium">العقارات المحفوظة</span>
              <Heart className="h-4 w-4 text-gold" />
            </div>
            <p className="text-2xl font-bold text-ink tabular-nums">
              {favoritesCount}
            </p>
          </Card>
        </Link>

        <Card className="space-y-1">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-medium">طلبات العقار</span>
            <ClipboardList className="h-4 w-4 text-gold" />
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {requests.length}
          </p>
        </Card>

        <Card className="space-y-1">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-medium">مواعيد المعاينة</span>
            <CalendarClock className="h-4 w-4 text-gold" />
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {viewings.length}
          </p>
        </Card>

        <Link href="/conversations" className="block">
          <Card className="ios-card-interactive space-y-1">
            <div className="flex items-center justify-between text-ink-secondary">
              <span className="text-xs font-medium">المحادثات</span>
              <MessageSquare className="h-4 w-4 text-gold" />
            </div>
            <p className="text-sm font-semibold text-gold pt-1">
              عرض المحادثات والاستفسارات ←
            </p>
          </Card>
        </Link>
      </div>

      {/* Property Requests List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">طلباتي العقارية</h2>
          <Link
            href="/request-property"
            className="text-xs font-semibold text-gold hover:underline"
          >
            + إضافة طلب جديد
          </Link>
        </div>

        {requests.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title="لم تسجل طلب عقار بعد"
            description="سجّل مواصفات العقار الذي تبحث عنه في كربلاء ليصلك إشعار عند توفر عقار مطابق."
            action={
              <Link href="/request-property">
                <Button variant="primary" size="sm">
                  اطلب عقاراً الآن
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {requests.map((req) => (
              <Card key={req.id} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Badge tone="gold">
                    {PROPERTY_PURPOSE_LABELS[req.purpose]} ·{" "}
                    {PROPERTY_TYPE_LABELS[req.propertyType]}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {formatArabicDate(req.createdAt)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink">
                  المناطق: {req.preferredDistricts.join("، ")}
                </p>
                <p className="text-xs text-ink-secondary tabular-nums">
                  الميزانية:{" "}
                  {req.maxBudgetIqd
                    ? `حتى ${formatPriceIqd(req.maxBudgetIqd)}`
                    : "غير محددة"}
                </p>
                {req.notes ? (
                  <p className="text-xs text-ink-muted line-clamp-2">{req.notes}</p>
                ) : null}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Viewings */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-ink">مواعيد المعاينة</h2>
        {viewings.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="h-6 w-6" />}
            title="لا توجد طلبات معاينة حالياً"
            description="عند اختيار أي عقار يمكنك حجز موعد معاينة ومتابعة تأكيده من هنا."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {viewings.map((v) => (
              <Card key={v.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Badge tone={v.status === "confirmed" ? "success" : "warning"}>
                    {v.status}
                  </Badge>
                  <span className="text-xs text-ink-muted">{v.preferredDate}</span>
                </div>
                <h3 className="text-sm font-bold text-ink">{v.propertyTitle}</h3>
                <p className="text-xs text-ink-secondary">
                  الجهة المنسقة:{" "}
                  {v.handlerType === "admin" ? "إدارة مُلك" : "المكتب العقاري"}
                </p>
              </Card>
            ))}
          </div>
        )}
      </div>

      <FcmPermissionCard />
    </DashboardShell>
  );
}

export default function CustomerDashboardPage() {
  return (
    <RoleGate allowedRoles={["customer", "super_admin"]}>
      {(profile) => <CustomerDashboardContent profile={profile} />}
    </RoleGate>
  );
}
