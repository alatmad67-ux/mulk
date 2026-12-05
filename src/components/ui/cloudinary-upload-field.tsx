"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  type UploadPurpose,
} from "@/lib/cloudinary/shared";
import { toSafeArabicError } from "@/lib/errors";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface UploadedCloudinaryAsset {
  publicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
}

interface UploadQueueItem {
  key: string;
  name: string;
  status: "uploading" | "done" | "error";
  error?: string;
}

interface CloudinaryUploadFieldProps {
  purpose: UploadPurpose;
  label?: string;
  disabled?: boolean;
  multiple?: boolean;
  maxFiles?: number;
  existingCount?: number;
  onUploadingChange?: (uploading: boolean) => void;
  onUploaded: (asset: UploadedCloudinaryAsset) => void;
}

function translateCloudinaryError(rawMessage: string): string {
  if (rawMessage.includes("missing permissions") || rawMessage.includes("create")) {
    return "مفتاح Cloudinary المهيأ على الخادم لا يملك صلاحية الرفع (create). يرجى تفعيل صلاحية Upload/Create لمفتاح مُلك في Cloudinary.";
  }
  return rawMessage || "فشل رفع الصورة إلى Cloudinary.";
}

export function CloudinaryUploadField({
  purpose,
  label = "رفع صورة موثقة",
  disabled = false,
  multiple = false,
  maxFiles = 15,
  existingCount = 0,
  onUploadingChange,
  onUploaded,
}: CloudinaryUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const uploadedSignaturesRef = useRef<Set<string>>(new Set());
  const [uploading, setUploading] = useState(false);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function uploadSingleFile(
    file: File,
    key: string
  ): Promise<UploadedCloudinaryAsset | null> {
    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
      setQueue((prev) =>
        prev.map((q) =>
          q.key === key
            ? { ...q, status: "error", error: "صيغة غير مدعومة (JPG/PNG/WebP/AVIF)" }
            : q
        )
      );
      return null;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setQueue((prev) =>
        prev.map((q) =>
          q.key === key ? { ...q, status: "error", error: "يتجاوز الحد (8 MB)" } : q
        )
      );
      return null;
    }

    try {
      let uploadFile: File = file;
      // Client-side optimization for large mobile camera images (> 1.2 MB)
      if (
        typeof document !== "undefined" &&
        file.size > 1_200_000 &&
        ["image/jpeg", "image/png", "image/webp"].includes(file.type)
      ) {
        try {
          const bitmap = await createImageBitmap(file);
          const maxDim = 1920;
          const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
          const targetW = Math.max(1, Math.round(bitmap.width * scale));
          const targetH = Math.max(1, Math.round(bitmap.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(bitmap, 0, 0, targetW, targetH);
            const targetMime =
              file.type === "image/png" ? "image/webp" : file.type;
            const blob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, targetMime, 0.85)
            );
            if (blob && blob.size > 0 && blob.size < file.size) {
              uploadFile = new File([blob], file.name, { type: blob.type });
            }
          }
          bitmap.close?.();
        } catch {
          // Keep original file if browser canvas compression fails
        }
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const fbUser = getFirebaseAuth()?.currentUser;
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          if (idToken) headers.Authorization = `Bearer ${idToken}`;
        } catch {
          // Cookie session still works when already signed in
        }
      }

      const signRes = await fetch("/api/cloudinary/sign", {
        method: "POST",
        headers,
        body: JSON.stringify({
          purpose,
          mimeType: uploadFile.type,
          fileSizeBytes: uploadFile.size,
        }),
      });

      const signData = (await signRes.json()) as {
        error?: string;
        cloudName?: string;
        apiKey?: string;
        timestamp?: number;
        signature?: string;
        folder?: string;
        publicId?: string;
        allowedFormats?: string;
        uploadPreset?: string;
      };

      if (!signRes.ok || !signData.signature || !signData.cloudName) {
        throw new Error(signData.error || "تعذر الحصول على توقيع الرفع.");
      }

      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("api_key", signData.apiKey!);
      formData.append("timestamp", String(signData.timestamp));
      formData.append("signature", signData.signature);
      formData.append("allowed_formats", signData.allowedFormats!);
      if (signData.uploadPreset) {
        formData.append("upload_preset", signData.uploadPreset);
      }
      // Note: Do not send folder/public_id when using the "mulk" preset,
      // as the preset controls asset_folder=mulk-karbala and filename+unique_suffix.
      const contextHeader = signData as { context?: string };
      if (contextHeader.context) {
        formData.append("context", contextHeader.context);
      }

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${signData.cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      const uploadData = (await uploadRes.json()) as {
        error?: { message?: string };
        public_id?: string;
        secure_url?: string;
        width?: number;
        height?: number;
        format?: string;
        bytes?: number;
      };

      if (!uploadRes.ok || !uploadData.secure_url || !uploadData.public_id) {
        throw new Error(
          translateCloudinaryError(uploadData.error?.message || "")
        );
      }

      const asset: UploadedCloudinaryAsset = {
        publicId: uploadData.public_id,
        secureUrl: uploadData.secure_url,
        width: uploadData.width ?? 0,
        height: uploadData.height ?? 0,
        format: uploadData.format ?? "jpg",
        bytes: uploadData.bytes ?? file.size,
      };

      uploadedSignaturesRef.current.add(key);
      setQueue((prev) =>
        prev.map((q) => (q.key === key ? { ...q, status: "done" } : q))
      );
      onUploaded(asset);
      return asset;
    } catch (err) {
      const msg = toSafeArabicError(err, "فشل رفع الصورة، يرجى المحاولة مجدداً.");
      setQueue((prev) =>
        prev.map((q) =>
          q.key === key ? { ...q, status: "error", error: msg } : q
        )
      );
      return null;
    }
  }

  async function handleFilesChange(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setStatusMessage(null);

    const remainingSlots = Math.max(0, maxFiles - existingCount);
    if (multiple && remainingSlots === 0) {
      setError(`تم الوصول للحد الأقصى للصور (${maxFiles} صورة).`);
      return;
    }

    const selected = Array.from(fileList).slice(
      0,
      multiple ? remainingSlots : 1
    );

    const deduped: Array<{ file: File; key: string }> = [];
    const seenInBatch = new Set<string>();
    for (const file of selected) {
      const key = `${file.name}:${file.size}:${file.lastModified}`;
      if (seenInBatch.has(key) || uploadedSignaturesRef.current.has(key)) {
        continue;
      }
      seenInBatch.add(key);
      deduped.push({ file, key });
    }

    if (deduped.length === 0) {
      setError("تم اختيار هذه الصور مسبقاً.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setUploading(true);
    onUploadingChange?.(true);
    setQueue(
      deduped.map(({ file, key }) => ({
        key,
        name: file.name,
        status: "uploading",
      }))
    );

    let successCount = 0;
    let failCount = 0;

    for (const { file, key } of deduped) {
      const uploaded = await uploadSingleFile(file, key);
      if (uploaded) successCount += 1;
      else failCount += 1;
    }

    if (successCount > 0 && failCount === 0) {
      setStatusMessage(
        successCount === 1
          ? "تم التحقق من الصورة ورفعها بنجاح."
          : `تم رفع ${successCount} صور بنجاح.`
      );
    } else if (successCount > 0 && failCount > 0) {
      setStatusMessage(`تم رفع ${successCount} صور بنجاح.`);
      setError(`تعذر رفع ${failCount} صورة — راجع التفاصيل أدناه.`);
    } else if (failCount > 0) {
      setError("تعذر رفع الصور المختارة.");
    }

    setUploading(false);
    onUploadingChange?.(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed border-line-strong bg-surface-muted/40 p-4",
        disabled && "opacity-60"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple={multiple}
        accept={ALLOWED_IMAGE_MIME_TYPES.join(",")}
        className="hidden"
        disabled={disabled || uploading}
        onChange={(e) => void handleFilesChange(e.target.files)}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ShieldCheck className="h-4 w-4 text-gold" />
            <span>{label}</span>
          </div>
          <p className="text-xs text-ink-muted">
            رفع موقّع إلى Cloudinary — الصيغ: JPG/JPEG/PNG/WebP/AVIF (حتى 8 MB للصورة).
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>جاري الرفع...</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4" />
              <span>{multiple ? "اختيار صور" : "اختيار صورة"}</span>
            </>
          )}
        </Button>
      </div>

      {queue.length > 0 ? (
        <div className="mt-3 space-y-1.5">
          {queue.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-2 rounded-xl bg-surface/80 px-3 py-1.5 text-[11px]"
            >
              <span className="truncate text-ink">{item.name}</span>
              {item.status === "uploading" ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-gold">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>يرفع...</span>
                </span>
              ) : item.status === "done" ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>تم</span>
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 text-rose-600 dark:text-rose-400">
                  <XCircle className="h-3 w-3" />
                  <span>{item.error || "فشل"}</span>
                </span>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {statusMessage ? (
        <p className="mt-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          {statusMessage}
        </p>
      ) : null}

      {error ? (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
