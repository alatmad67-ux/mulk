import { v2 as cloudinary } from "cloudinary";
import { isCloudinaryConfigured, publicEnv } from "@/lib/env";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  isAllowedImageMime,
  isAllowedUploadPurpose,
  type UploadPurpose,
} from "./shared";

export {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  isAllowedImageMime,
  isAllowedUploadPurpose,
  type UploadPurpose,
};

export interface SignedUploadParams {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId: string;
  allowedFormats: string;
  uploadPreset?: string;
}

export function createSignedCloudinaryUpload(params: {
  uid: string;
  purpose: UploadPurpose;
}): SignedUploadParams {
  if (!isCloudinaryConfigured()) {
    throw new Error("إعدادات Cloudinary غير مكتملة على الخادم.");
  }

  const cloudName = (
    process.env.CLOUDINARY_CLOUD_NAME || publicEnv.cloudinaryCloudName
  ).trim();
  const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
  const uploadPreset = (process.env.CLOUDINARY_UPLOAD_PRESET ?? "").trim();

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `mulk-karbala/${params.purpose}/${params.uid}`;
  const randomToken = crypto.randomUUID().slice(0, 8);
  const publicId = `${params.purpose}_${timestamp}_${randomToken}`;
  const allowedFormats = "jpg,jpeg,png,webp,avif";

  const paramsToSign: Record<string, string | number> = {
    allowed_formats: allowedFormats,
    folder,
    public_id: publicId,
    timestamp,
  };

  if (uploadPreset) {
    paramsToSign.upload_preset = uploadPreset;
  }

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    publicId,
    allowedFormats,
    ...(uploadPreset ? { uploadPreset } : {}),
  };
}
