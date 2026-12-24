import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { ConvexHttpClient } from "convex/browser";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

// Load .env.local simply without extra deps
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const rawValue = match[2].split(" #")[0].trim().replace(/^["']|["']$/g, "");
      if (!process.env[key]) {
        process.env[key] = rawValue;
      }
    }
  }
}

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
if (!convexUrl) {
  throw new Error("NEXT_PUBLIC_CONVEX_URL is missing in .env.local");
}

const endpoint = (process.env.RUSTFS_ENDPOINT || "http://127.0.0.1:9000").replace(/\/+$/, "");
const accessKeyId = process.env.RUSTFS_ACCESS_KEY || "rustfsadmin";
const secretAccessKey = process.env.RUSTFS_SECRET_KEY || "rustfsadmin";
const bucket = process.env.RUSTFS_BUCKET || "blog-images";
const region = process.env.RUSTFS_REGION || "us-east-1";

const s3 = new S3Client({
  region,
  endpoint,
  forcePathStyle: true,
  credentials: { accessKeyId, secretAccessKey },
});

const convex = new ConvexHttpClient(convexUrl);

async function ensureBucket() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    console.log(`Bucket "${bucket}" already exists.`);
  }
  catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
    console.log(`Created bucket "${bucket}".`);
  }
}

async function main() {
  await ensureBucket();

  const { api } = await import("../convex/_generated/api.js");
  const legacyPosts = await convex.query(api.posts.listPostsWithLegacyConvexImages, {});

  if (!legacyPosts || legacyPosts.length === 0) {
    console.log("No legacy Convex images left to migrate.");
    return;
  }

  console.log(`Found ${legacyPosts.length} post(s) with Convex storage images to copy to RustFS...`);

  for (const post of legacyPosts) {
    try {
      const res = await fetch(post.convexUrl);
      if (!res.ok) {
        console.error(`Failed to download image for "${post.title}" (${res.status})`);
        continue;
      }

      const rawBuffer = Buffer.from(await res.arrayBuffer());

      const { data, info } = await sharp(rawBuffer)
        .rotate()
        .resize({
          width: 1600,
          height: 1200,
          fit: "inside",
          withoutEnlargement: true,
        })
        .avif({ quality: 70, effort: 4, chromaSubsampling: "4:2:0" })
        .toBuffer({ resolveWithObject: true });

      const key = `blog/migrated/${post._id}.avif`;
      const imageUrl = `/api/images/${key}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: data,
          ContentType: "image/avif",
          CacheControl: "public, max-age=31536000, immutable",
          Metadata: {
            "migrated-from": "convex-storage",
            "post-id": post._id,
          },
        }),
      );

      await convex.mutation(api.posts.setPostRustfsImage, {
        postId: post._id,
        imageKey: key,
        imageUrl,
        imageFormat: "avif",
        imageSizeBytes: data.byteLength,
        imageWidth: info.width,
        imageHeight: info.height,
      });

      console.log(
        `Migrated "${post.title}": ${rawBuffer.byteLength} B -> ${data.byteLength} B AVIF (${info.width}x${info.height}) -> ${key}`,
      );
    }
    catch (err) {
      console.error(`Error migrating "${post.title}":`, err);
    }
  }

  console.log("Migration complete!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
