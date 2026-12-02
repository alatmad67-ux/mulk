import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  NotificationEventType,
  PromoCampaign,
  UserProfile,
} from "@/types/domain";

export interface DispatchNotificationInput {
  recipientUid: string;
  eventType: NotificationEventType;
  title: string;
  body: string;
  link: string;
  dedupeKey: string;
  imageUrl?: string | null;
}

export interface DispatchNotificationResult {
  created: boolean;
  fcmSent: boolean;
  pushSuccessCount: number;
  pushFailureCount: number;
  invalidTokensRemoved: number;
  error?: string;
}

function buildDeterministicNotificationId(
  recipientUid: string,
  dedupeKey: string
): string {
  return createHash("sha256")
    .update(`${recipientUid}:${dedupeKey}`)
    .digest("hex")
    .slice(0, 32);
}

/**
 * Creates a deduplicated in-app notification in Firestore and sends an FCM push
 * message when the user has enabled push notifications and registered valid tokens.
 */
export async function dispatchNotification(
  input: DispatchNotificationInput
): Promise<DispatchNotificationResult> {
  const empty: DispatchNotificationResult = {
    created: false,
    fcmSent: false,
    pushSuccessCount: 0,
    pushFailureCount: 0,
    invalidTokensRemoved: 0,
  };

  const admin = getAdminServices();
  if (!admin) return empty;

  const userSnap = await admin.db
    .collection(COLLECTIONS.USERS)
    .doc(input.recipientUid)
    .get();
  if (!userSnap.exists) return empty;

  const user = userSnap.data() as UserProfile;
  const prefs = user.notificationPrefs ?? {
    inApp: true,
    pushEnabled: true,
    mutedEvents: [],
  };

  if (prefs.mutedEvents?.includes(input.eventType)) {
    return empty;
  }

  const notificationId = buildDeterministicNotificationId(
    input.recipientUid,
    input.dedupeKey
  );
  const docRef = admin.db
    .collection(COLLECTIONS.NOTIFICATIONS)
    .doc(notificationId);
  const nowIso = new Date().toISOString();
  const cleanImage =
    typeof input.imageUrl === "string" && input.imageUrl.startsWith("https://")
      ? input.imageUrl
      : null;

  if (prefs.inApp) {
    try {
      await docRef.create({
        id: notificationId,
        recipientUid: input.recipientUid,
        eventType: input.eventType,
        title: input.title,
        body: input.body,
        imageUrl: cleanImage,
        link: input.link,
        dedupeKey: input.dedupeKey,
        isRead: false,
        fcmSent: false,
        fcmMessageId: null,
        createdAt: nowIso,
        readAt: null,
      });
    } catch {
      // Atomic deduplication: notification with the same dedupeKey already exists
      return empty;
    }
  }

  let fcmSent = false;
  let pushSuccessCount = 0;
  let pushFailureCount = 0;
  let invalidTokensRemoved = 0;
  let pushError: string | undefined;

  const tokens = Array.isArray(user.fcmTokens)
    ? Array.from(new Set(user.fcmTokens.map((t) => t.trim()).filter(Boolean)))
    : [];

  if (prefs.pushEnabled && tokens.length > 0) {
    try {
      const response = await admin.messaging.sendEachForMulticast({
        tokens,
        notification: {
          title: input.title,
          body: input.body,
          ...(cleanImage ? { imageUrl: cleanImage } : {}),
        },
        data: {
          notificationId,
          eventType: input.eventType,
          dedupeKey: input.dedupeKey,
          link: input.link,
          ...(cleanImage ? { imageUrl: cleanImage } : {}),
        },
        webpush: {
          fcmOptions: {
            link: input.link,
          },
          notification: {
            icon: "/icons/icon-192x192.png",
            badge: "/icons/badge-72x72.png",
            ...(cleanImage ? { image: cleanImage } : {}),
            tag: input.dedupeKey,
          },
        },
      });

      const invalidTokens: string[] = [];
      let firstMessageId: string | null = null;

      response.responses.forEach((res, index) => {
        if (res.success) {
          fcmSent = true;
          pushSuccessCount += 1;
          if (!firstMessageId && res.messageId) {
            firstMessageId = res.messageId;
          }
        } else {
          pushFailureCount += 1;
          if (
            res.error?.code === "messaging/registration-token-not-registered" ||
            res.error?.code === "messaging/invalid-registration-token"
          ) {
            invalidTokens.push(tokens[index]);
          } else if (!pushError && res.error?.code) {
            pushError = res.error.code;
          }
        }
      });

      if (invalidTokens.length > 0) {
        invalidTokensRemoved = invalidTokens.length;
        await admin.db
          .collection(COLLECTIONS.USERS)
          .doc(input.recipientUid)
          .update({
            fcmTokens: FieldValue.arrayRemove(...invalidTokens),
          });
      }

      if (fcmSent && prefs.inApp) {
        await docRef.update({
          fcmSent: true,
          fcmMessageId: firstMessageId,
        });
      }
    } catch (err) {
      pushFailureCount = tokens.length;
      pushError = err instanceof Error ? err.message.slice(0, 100) : "fcm_error";
    }
  }

  return {
    created: true,
    fcmSent,
    pushSuccessCount,
    pushFailureCount,
    invalidTokensRemoved,
    ...(pushError ? { error: pushError } : {}),
  };
}

/**
 * Atomically locks and executes a promotional campaign once, preventing duplicate
 * delivery across retries or concurrent cron invocations.
 */
export async function executePromoCampaign(
  campaignId: string
): Promise<PromoCampaign | null> {
  const admin = getAdminServices();
  if (!admin) return null;

  const campaignRef = admin.db
    .collection(COLLECTIONS.PROMO_CAMPAIGNS)
    .doc(campaignId);
  const nowIso = new Date().toISOString();

  const lockedCampaign = await admin.db.runTransaction(async (tx) => {
    const snap = await tx.get(campaignRef);
    if (!snap.exists) return null;
    const data = { id: snap.id, ...snap.data() } as PromoCampaign;
    if (data.status !== "scheduled") {
      return null;
    }
    tx.update(campaignRef, {
      status: "sending",
      updatedAt: nowIso,
    });
    return { ...data, status: "sending" as const };
  });

  if (!lockedCampaign) return null;

  try {
    let usersSnap: FirebaseFirestore.QuerySnapshot;
    if (lockedCampaign.targetAudience === "all") {
      usersSnap = await admin.db
        .collection(COLLECTIONS.USERS)
        .where("accountStatus", "==", "active")
        .limit(500)
        .get();
    } else {
      usersSnap = await admin.db
        .collection(COLLECTIONS.USERS)
        .where("role", "==", lockedCampaign.targetAudience)
        .where("accountStatus", "==", "active")
        .limit(500)
        .get();
    }

    const targetedUids = usersSnap.docs.map((d) => d.id);
    let inAppSentCount = 0;
    let pushSuccessCount = 0;
    let pushFailureCount = 0;
    let invalidTokensRemoved = 0;
    const errors = new Set<string>();

    const chunkSize = 20;
    for (let i = 0; i < targetedUids.length; i += chunkSize) {
      const chunk = targetedUids.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map((uid) =>
          dispatchNotification({
            recipientUid: uid,
            eventType: "promotional_campaign",
            title: lockedCampaign.title,
            body: lockedCampaign.body,
            imageUrl: lockedCampaign.imageUrl,
            link: lockedCampaign.link || "/notifications",
            dedupeKey: `promo_${campaignId}`,
          })
        )
      );

      for (const r of results) {
        if (r.created) inAppSentCount += 1;
        pushSuccessCount += r.pushSuccessCount;
        pushFailureCount += r.pushFailureCount;
        invalidTokensRemoved += r.invalidTokensRemoved;
        if (r.error) errors.add(r.error);
      }
    }

    const finishedIso = new Date().toISOString();
    const finalPatch: Partial<PromoCampaign> = {
      status: "sent",
      sentAt: finishedIso,
      targetedCount: targetedUids.length,
      inAppSentCount,
      pushSuccessCount,
      pushFailureCount,
      invalidTokensRemoved,
      errorSummary: errors.size > 0 ? Array.from(errors).join(", ") : null,
      updatedAt: finishedIso,
    };

    await campaignRef.update(finalPatch);
    return { ...lockedCampaign, ...finalPatch };
  } catch (err) {
    const failedIso = new Date().toISOString();
    const errorSummary =
      err instanceof Error ? err.message.slice(0, 160) : "campaign_failed";
    await campaignRef.update({
      status: "failed",
      errorSummary,
      updatedAt: failedIso,
    });
    return { ...lockedCampaign, status: "failed", errorSummary, updatedAt: failedIso };
  }
}
