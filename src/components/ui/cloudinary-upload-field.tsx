"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, ShieldCheck, AlertCircle } from "lucide-react";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  type UploadPurpose,
} from "@/lib/cloudinary/shared";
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

interface CloudinaryUploadFieldProps {
  purpose: UploadPurpose;
  label?: string;
  disabled?: boolean;
  onUploaded: (asset: UploadedCloudinaryAsset) => void;
}

export function CloudinaryUploadField({
  purpose,
  label = "رفع صورة موثقة",
  disabled = false,
  onUploaded,
}: CloudinaryUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setError(null);
    setStatusMessage(null);

    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
      setError("صيغة الملف غير مدعومة. المسموح: JPG، PNG، WebP، AVIF.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setError("حجم الصورة يتجاوز الحد الأقصى المسموح (8 ميغابايت).");
      return;
    }

    setUploading(true);
    try {
      const signRes = await fetch("/api/cloudinary/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose,
          mimeType: file.type,
          fileSizeBytes: file.size,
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
      };

      if (!signRes.ok || !signData.signature || !signData.cloudName) {
        throw new Error(signData.error || "تعذر الحصول على توقيع الرفع من الخادم.");
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", signData.apiKey!);
      formData.append("timestamp", String(signData.timestamp));
      formData.append("signature", signData.signature);
      formData.append("folder", signData.folder!);
      formData.append("public_id", signData.publicId!);
      formData.append("allowed_formats", signData.allowedFormats!);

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
          uploadData.error?.message || "فشل رفع الصورة إلى Cloudinary."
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

      setStatusMessage("تم التحقق من الصورة ورفعها بأمان.");
      onUploaded(asset);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ أثناء رفع الصورة.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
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
        accept={ALLOWED_IMAGE_MIME_TYPES.join(",")}
        className="hidden"
        disabled={disabled || uploading}
        onChange={(e) => handleFileChange(e.target.files?.[0])}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ShieldCheck className="h-4 w-4 text-gold" />
            <span>{label}</span>
          </div>
          <p className="text-xs text-ink-muted">
            رفع موقّع من الخادم إلى Cloudinary — الصيغ: JPG/PNG/WebP/AVIF (حتى 8 MB).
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
              <span>اختيار صورة</span>
            </>
          )}
        </Button>
      </div>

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
