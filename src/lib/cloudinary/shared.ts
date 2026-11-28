export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

export type UploadPurpose =
  | "property"
  | "office_logo"
  | "office_cover"
  | "avatar"
  | "payment_receipt";

const ALLOWED_PURPOSES = new Set<UploadPurpose>([
  "property",
  "office_logo",
  "office_cover",
  "avatar",
  "payment_receipt",
]);

export function isAllowedUploadPurpose(value: unknown): value is UploadPurpose {
  return (
    typeof value === "string" && ALLOWED_PURPOSES.has(value as UploadPurpose)
  );
}

export function isAllowedImageMime(mimeType: unknown): boolean {
  return (
    typeof mimeType === "string" &&
    (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)
  );
}
