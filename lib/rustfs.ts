import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import crypto from "node:crypto";

export type RustfsConfig = {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  region: string;
};

export function getRustfsConfig(): RustfsConfig {
  return {
    endpoint: (process.env.RUSTFS_ENDPOINT?.trim() || "http://127.0.0.1:9000").replace(
      /\/+$/,
      "",
    ),
    accessKeyId: process.env.RUSTFS_ACCESS_KEY?.trim() || "rustfsadmin",
    secretAccessKey: process.env.RUSTFS_SECRET_KEY?.trim() || "rustfsadmin",
    bucket: process.env.RUSTFS_BUCKET?.trim() || "blog-images",
    region: process.env.RUSTFS_REGION?.trim() || "us-east-1",
  };
}

export function createRustfsClient(config = getRustfsConfig()) {
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

let bucketReadyPromise: Promise<void> | null = null;

export async function ensureRustfsBucket(): Promise<void> {
  if (bucketReadyPromise) {
    return bucketReadyPromise;
  }

  bucketReadyPromise = (async () => {
    const config = getRustfsConfig();
    const client = createRustfsClient(config);

    try {
      await client.send(new HeadBucketCommand({ Bucket: config.bucket }));
    }
    catch {
      await client.send(new CreateBucketCommand({ Bucket: config.bucket }));
    }
  })().catch((error) => {
    bucketReadyPromise = null;
    throw error;
  });

  return bucketReadyPromise;
}

export function generateRustfsImageKey(prefix = "blog"): string {
  const dateSegment = new Date().toISOString().slice(0, 10);
  const randomId = crypto.randomUUID();
  return `${prefix}/${dateSegment}/${randomId}.avif`;
}

export function buildRustfsProxyUrl(key: string): string {
  const encoded = key
    .split("/")
    .map(segment => encodeURIComponent(segment))
    .join("/");
  return `/api/images/${encoded}`;
}

export async function uploadImageToRustfs(params: {
  buffer: Buffer;
  contentType: string;
  key?: string;
  metadata?: Record<string, string>;
}): Promise<{ key: string; url: string }> {
  await ensureRustfsBucket();
  const config = getRustfsConfig();
  const client = createRustfsClient(config);
  const key = params.key ?? generateRustfsImageKey();

  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: params.buffer,
      ContentType: params.contentType,
      CacheControl: "public, max-age=31536000, immutable",
      Metadata: params.metadata,
    }),
  );

  return {
    key,
    url: buildRustfsProxyUrl(key),
  };
}

export async function getImageFromRustfs(key: string) {
  const config = getRustfsConfig();
  const client = createRustfsClient(config);

  const response = await client.send(
    new GetObjectCommand({
      Bucket: config.bucket,
      Key: key,
    }),
  );

  return response;
}

export async function deleteImageFromRustfs(key: string): Promise<void> {
  const config = getRustfsConfig();
  const client = createRustfsClient(config);

  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: key,
    }),
  );
}
