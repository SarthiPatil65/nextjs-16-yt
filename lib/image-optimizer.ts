import sharp from "sharp";

export type OptimizeImageOptions = {
  maxWidth: number;
  maxHeight: number;
  avifQuality: number;
  maxInputSizeBytes: number;
};

export type OptimizedImageResult = {
  buffer: Buffer;
  format: "avif";
  contentType: "image/avif";
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes: number;
  compressionRatio: number;
  wasCompressedToFit: boolean;
  appliedQuality: number;
};

// Hard ceiling to protect server memory while still accepting oversized images for auto-compression
export const HARD_RAW_INPUT_LIMIT_BYTES = 50 * 1024 * 1024; // 50 MB

export async function optimizeImageToAvif(
  inputBuffer: Buffer,
  options: OptimizeImageOptions,
): Promise<OptimizedImageResult> {
  const originalSizeBytes = inputBuffer.byteLength;
  if (originalSizeBytes === 0) {
    throw new Error("Uploaded image file is empty");
  }

  if (originalSizeBytes > HARD_RAW_INPUT_LIMIT_BYTES) {
    throw new Error(
      `Raw image exceeds server safety limit of ${Math.round(HARD_RAW_INPUT_LIMIT_BYTES / (1024 * 1024))} MB.`,
    );
  }

  const baseImage = sharp(inputBuffer, { failOn: "error" });
  const metadata = await baseImage.metadata();

  if (!metadata.format) {
    throw new Error("Unsupported or unrecognized image format.");
  }

  const targetMaxBytes = options.maxInputSizeBytes;
  const baseQuality = Math.min(95, Math.max(35, Math.round(options.avifQuality)));
  const baseWidth = Math.min(4096, Math.max(200, Math.round(options.maxWidth)));
  const baseHeight = Math.min(4096, Math.max(200, Math.round(options.maxHeight)));

  const exceededInputLimit = originalSizeBytes > targetMaxBytes;

  // Progressive AVIF compression ladder: starts with user's configured preset,
  // then steps down quality and dimensions only if the image is still beyond targetMaxBytes.
  const attempts: Array<{ scale: number; quality: number }> = [
    { scale: 1, quality: baseQuality },
    {
      scale: 1,
      quality: Math.max(35, baseQuality - 15),
    },
    {
      scale: 0.85,
      quality: Math.min(baseQuality, 50),
    },
    {
      scale: 0.7,
      quality: Math.min(baseQuality, 40),
    },
    { scale: 0.55, quality: 32 },
    { scale: 0.4, quality: 25 },
  ];

  let bestData: Buffer | null = null;
  let bestInfo: { width: number; height: number } | null = null;
  let bestQuality = baseQuality;
  let attemptsUsed = 0;

  for (const attempt of attempts) {
    attemptsUsed += 1;
    const width = Math.max(200, Math.round(baseWidth * attempt.scale));
    const height = Math.max(200, Math.round(baseHeight * attempt.scale));

    const { data, info } = await sharp(inputBuffer, { failOn: "error" })
      .rotate()
      .resize({
        width,
        height,
        fit: "inside",
        withoutEnlargement: true,
      })
      .avif({
        quality: attempt.quality,
        effort: 4,
        chromaSubsampling: "4:2:0",
      })
      .toBuffer({ resolveWithObject: true });

    bestData = data;
    bestInfo = { width: info.width, height: info.height };
    bestQuality = attempt.quality;

    if (data.byteLength <= targetMaxBytes) {
      break;
    }
  }

  if (!bestData || !bestInfo) {
    throw new Error("Failed to encode image as AVIF.");
  }

  if (bestData.byteLength > targetMaxBytes) {
    throw new Error(
      `Image could not be compressed under the configured limit of ${targetMaxBytes} bytes (smallest AVIF result was ${bestData.byteLength} bytes). Please choose a smaller image.`,
    );
  }

  const sizeBytes = bestData.byteLength;
  const compressionRatio
    = originalSizeBytes > 0
      ? Number(((1 - sizeBytes / originalSizeBytes) * 100).toFixed(1))
      : 0;

  return {
    buffer: bestData,
    format: "avif",
    contentType: "image/avif",
    width: bestInfo.width,
    height: bestInfo.height,
    sizeBytes,
    originalSizeBytes,
    compressionRatio,
    wasCompressedToFit: exceededInputLimit || attemptsUsed > 1,
    appliedQuality: bestQuality,
  };
}
