import { NextResponse } from "next/server";
import { connection } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/server";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { executePromoCampaign } from "@/lib/notifications/service";

export async function GET(request: Request) {
  await connection();

  const cronSecret = (process.env.CRON_SECRET ?? "").trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const hasValidCronSecret =
    Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

  if (!hasValidCronSecret) {
    const adminAuth = await requireSuperAdmin();
    if (!adminAuth.ok) {
      return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
    }
  }

  const admin = getAdminServices();
  if (!admin) {
    return NextResponse.json(
      { error: "خدمة Firebase Admin غير مهيأة." },
      { status: 503 }
    );
  }

  const nowIso = new Date().toISOString();
  const dueSnap = await admin.db
    .collection(COLLECTIONS.PROMO_CAMPAIGNS)
    .where("status", "==", "scheduled")
    .where("scheduledAt", "<=", nowIso)
    .orderBy("scheduledAt", "asc")
    .limit(10)
    .get();

  const results = [];
  for (const doc of dueSnap.docs) {
    const executed = await executePromoCampaign(doc.id);
    if (executed) {
      results.push({
        id: executed.id,
        status: executed.status,
        targetedCount: executed.targetedCount,
        pushSuccessCount: executed.pushSuccessCount,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    processed: results.length,
    results,
    timestamp: nowIso,
  });
}
