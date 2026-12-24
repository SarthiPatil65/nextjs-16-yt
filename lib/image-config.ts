import z from "zod";

export type ImagePresetId = "compact" | "balanced" | "high";

export type ImageSizePreset = {
  id: ImagePresetId;
  label: string;
  description: string;
  maxWidth: number;
  maxHeight: number;
  avifQuality: number;
};

export const IMAGE_SIZE_PRESETS: Record<ImagePresetId, ImageSizePreset> = {
  compact: {
    id: "compact",
    label: "Compact",
    description: "Fast loading thumbnails and lightweight blog cards.",
    maxWidth: 1200,
    maxHeight: 900,
    avifQuality: 60,
  },
  balanced: {
    id: "balanced",
    label: "Balanced",
    description: "Recommended balance between AVIF quality and file size.",
    maxWidth: 1600,
    maxHeight: 1200,
    avifQuality: 70,
  },
  high: {
    id: "high",
    label: "High Quality",
    description: "Crisp detail for high-resolution hero and article images.",
    maxWidth: 2400,
    maxHeight: 1800,
    avifQuality: 82,
  },
};

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/tiff",
  "image/bmp",
  "image/svg+xml",
  "image/heic",
  "image/heif",
] as const;

export const ALLOWED_IMAGE_ACCEPT = "image/*";

export const DEFAULT_MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MIN_UPLOAD_SIZE_BYTES = 100 * 1024; // 100 KB
export const MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const RESPONSIVE_IMAGE_SIZES = {
  card: "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
  articleHero: "(max-width: 768px) 100vw, (max-width: 1200px) 90vw, 768px",
  avatar: "80px",
} as const;

export const FALLBACK_BLOG_IMAGE
  = "https://images.unsplash.com/photo-1761019646782-4bc46ba43fe9?q=80&w=1631&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0)
    return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** exponent;
  return `${value >= 10 || exponent === 0
    ? Math.round(value)
    : value.toFixed(2)} ${units[exponent]}`;
}

export function validateImageFileClient(
  file: File,
  maxSizeBytes: number,
): string | null {
  if (!file.type.startsWith("image/")) {
    return "Please select a valid image file.";
  }

  if (file.size > maxSizeBytes) {
    return `Image size (${formatBytes(file.size)}) exceeds the target limit of ${formatBytes(maxSizeBytes)} and will be automatically compressed to AVIF.`;
  }

  return null;
}

export const siteSettingsSchema = z.object({
  allowUserBlogUpload: z.boolean(),
  allowUserBlogSharing: z.boolean(),
  maxImageUploadSizeMb: z.number().min(0.1).max(50),
  imagePreset: z.enum(["compact", "balanced", "high"]),
  maxImageWidth: z.number().int().min(200).max(4096),
  maxImageHeight: z.number().int().min(200).max(4096),
  avifQuality: z.number().int().min(35).max(95),
});
