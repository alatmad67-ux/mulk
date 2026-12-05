import { NextResponse } from "next/server";
import { requireServerUser } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { AuditLogEntry } from "@/types/domain";

export async function GET() {
  const auth = await requireServerUser();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { profile } = auth.user;
  if (profile.role !== "office" || !profile.officeId) {
    return NextResponse.json(
      { error: "سجل النشاط متاح لحساب المكتب العقاري فقط." },
      { status: 403 }
    );
  }

  const admin = getAdminServices()!;
  const [byActorSnap, byOfficeMetaSnap] = await Promise.all([
    admin.db
      .collection(COLLECTIONS.AUDIT_LOGS)
      .where("actorUid", "==", profile.uid)
      .limit(50)
      .get(),
    admin.db
      .collection(COLLECTIONS.AUDIT_LOGS)
      .where("metadata.officeId", "==", profile.officeId)
      .limit(50)
      .get(),
  ]);

  const map = new Map<string, AuditLogEntry>();
  for (const d of [...byActorSnap.docs, ...byOfficeMetaSnap.docs]) {
    map.set(d.id, { id: d.id, ...d.data() } as AuditLogEntry);
  }

  const logs = Array.from(map.values())
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 50);

  return NextResponse.json({ logs });
}
