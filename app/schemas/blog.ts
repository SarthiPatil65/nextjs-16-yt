import z from "zod";

export const postSchema = z.object({
  title: z.string().trim().min(3).max(100),
  content: z.string().trim().min(10),
  image: z.instanceof(File, { message: "Please select an image to upload." }),
});

export const postCreatePayloadSchema = z.object({
  title: z.string().trim().min(3).max(100),
  content: z.string().trim().min(10),
  imageStorageId: z.string().optional(),
  imageUrl: z.string().url().optional(),
  imageKey: z.string().optional(),
  imageFormat: z.string().optional(),
  imageSizeBytes: z.number().optional(),
  imageWidth: z.number().optional(),
  imageHeight: z.number().optional(),
  storageProvider: z.enum(["cloudflare-r2", "convex"]).optional(),
  published: z.boolean().optional(),
});
