import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminServices } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { NotificationEventType, UserProfile } from "@/types/domain";

export interface DispatchNotificationInput {
  recipientUid: string;
  eventType: NotificationEventType;
  title: string;
  body: string;
  link: string;
  dedupeKey: string;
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
 * message when the user has enabled push notifications and registered tokens.
 */
export async function dispatchNotification(
  input: DispatchNotificationInput
): Promise<{ created: boolean; fcmSent: boolean }> {
  const admin = getAdminServices();
  if (!admin) return { created: false, fcmSent: false };

  const userSnap = await admin.db
    .collection(COLLECTIONS.USERS)
    .doc(input.recipientUid)
    .get();
  if (!userSnap.exists) return { created: false, fcmSent: false };

  const user = userSnap.data() as UserProfile;
  const prefs = user.notificationPrefs ?? {
    inApp: true,
    pushEnabled: true,
    mutedEvents: [],
  };

  if (prefs.mutedEvents?.includes(input.eventType)) {
    return { created: false, fcmSent: false };
  }

  const notificationId = buildDeterministicNotificationId(
    input.recipientUid,
    input.dedupeKey
  );
  const docRef = admin.db
    .collection(COLLECTIONS.NOTIFICATIONS)
    .doc(notificationId);
  const nowIso = new Date().toISOString();

  if (prefs.inApp) {
    try {
      await docRef.create({
        id: notificationId,
        recipientUid: input.recipientUid,
        eventType: input.eventType,
        title: input.title,
        body: input.body,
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
      return { created: false, fcmSent: false };
    }
  }

  let fcmSent = false;
  const tokens = Array.isArray(user.fcmTokens) ? user.fcmTokens.filter(Boolean) : [];

  if (prefs.pushEnabled && tokens.length > 0) {
    try {
      const response = await admin.messaging.sendEachForMulticast({
        tokens,
        notification: {
          title: input.title,
          body: input.body,
        },
        data: {
          notificationId,
          eventType: input.eventType,
          dedupeKey: input.dedupeKey,
          link: input.link,
        },
        webpush: {
          fcmOptions: {
            link: input.link,
          },
          notification: {
            icon: "/icons/icon-192x192.png",
            badge: "/icons/badge-72x72.png",
            tag: input.dedupeKey,
          },
        },
      });

      const invalidTokens: string[] = [];
      let firstMessageId: string | null = null;

      response.responses.forEach((res, index) => {
        if (res.success) {
          fcmSent = true;
          if (!firstMessageId && res.messageId) {
            firstMessageId = res.messageId;
          }
        } else if (
          res.error?.code === "messaging/registration-token-not-registered" ||
          res.error?.code === "messaging/invalid-registration-token"
        ) {
          invalidTokens.push(tokens[index]);
        }
      });

      if (invalidTokens.length > 0) {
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
    } catch {
      // Push failure must not break the primary business action
    }
  }

  return { created: true, fcmSent };
}
