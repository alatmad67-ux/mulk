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
  uploadPreset: string;
  allowedFormats: string;
  context: string;
  folder?: string;
  publicId?: string;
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
  const uploadPreset = (
    process.env.CLOUDINARY_UPLOAD_PRESET || "mulk"
  ).trim();

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormats = "jpg,jpeg,png,webp,avif";
  const context = `purpose=${params.purpose}|uid=${params.uid}`;

  // Align strictly with the signed "mulk" preset (Asset Folder: mulk-karbala,
  // Public ID: filename + unique suffix, Display Name: filename, Overwrite: false)
  // without sending conflicting folder or public_id overrides.
  const paramsToSign: Record<string, string | number> = {
    allowed_formats: allowedFormats,
    context,
    timestamp,
    upload_preset: uploadPreset,
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    uploadPreset,
    allowedFormats,
    context,
    folder: `mulk-karbala`,
  };
}
