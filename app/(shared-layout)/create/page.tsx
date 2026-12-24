"use client";

import type z from "zod";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "convex/react";
import { ImagePlus, Info, Loader2, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { revalidateBlogCacheAction } from "@/app/actions";
import { postSchema } from "@/app/schemas/blog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import {
  ALLOWED_IMAGE_ACCEPT,
  DEFAULT_MAX_UPLOAD_SIZE_BYTES,
  formatBytes,
} from "@/lib/image-config";

type UploadApiResponse = {
  storageProvider?: "rustfs";
  imageKey?: string;
  imageUrl?: string;
  format: string;
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes: number;
  compressionRatio: number;
  wasCompressedToFit?: boolean;
  appliedQuality?: number;
  error?: string;
};

export default function CreateRoute() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [willAutoCompress, setWillAutoCompress] = useState(false);
  const [publishNow, setPublishNow] = useState(true);

  const profile = useQuery(api.users.getCurrentProfile);
  const publicSettings = useQuery(api.settings.getPublicSettings);
  const createPost = useMutation(api.posts.createPost);

  const maxUploadSizeBytes
    = profile?.settings?.maxImageUploadSizeBytes
      ?? publicSettings?.maxImageUploadSizeBytes
      ?? DEFAULT_MAX_UPLOAD_SIZE_BYTES;

  const maxImageWidth
    = profile?.settings?.maxImageWidth
      ?? publicSettings?.maxImageWidth
      ?? 1600;

  const maxImageHeight
    = profile?.settings?.maxImageHeight
      ?? publicSettings?.maxImageHeight
      ?? 1200;

  const avifQuality
    = profile?.settings?.avifQuality
      ?? publicSettings?.avifQuality
      ?? 70;

  const canUpload = profile?.permissions?.canUploadBlogs ?? false;
  const isAdmin = Boolean(profile?.permissions?.isAdmin);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  const form = useForm({
    resolver: zodResolver(postSchema),
    defaultValues: {
      content: "",
      title: "",
      image: undefined,
    },
  });

  function onSubmit(values: z.infer<typeof postSchema>) {
    if (!canUpload) {
      toast.error(
        "Blog upload permission is currently disabled by the administrator.",
      );
      return;
    }

    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.append("file", values.image);

        const uploadResponse = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        const uploadResult = (await uploadResponse.json()) as UploadApiResponse;
        if (!uploadResponse.ok || uploadResult.error) {
          toast.error(uploadResult.error ?? "Failed to upload image.");
          return;
        }

        if (!uploadResult.imageKey || !uploadResult.imageUrl) {
          toast.error("Upload failed to return a valid RustFS image reference.");
          return;
        }

        const result = await createPost({
          title: values.title,
          body: values.content,
          imageKey: uploadResult.imageKey,
          imageUrl: uploadResult.imageUrl,
          imageFormat: uploadResult.format,
          imageSizeBytes: uploadResult.sizeBytes,
          imageWidth: uploadResult.width,
          imageHeight: uploadResult.height,
          storageProvider: "rustfs",
          published: isAdmin
            ? publishNow
            : false,
        });

        const compressionSummary = uploadResult.wasCompressedToFit
          ? `Compressed from ${formatBytes(uploadResult.originalSizeBytes)} → ${formatBytes(uploadResult.sizeBytes)} AVIF (Q${uploadResult.appliedQuality ?? avifQuality})`
          : `Optimized to AVIF (${formatBytes(uploadResult.sizeBytes)}, ${uploadResult.compressionRatio}% smaller)`;

        if (result.published) {
          await revalidateBlogCacheAction();
          toast.success(`Blog published! ${compressionSummary}.`);
          router.push("/blog");
        }
        else {
          toast.success(
            `Blog pushed to Admin review! ${compressionSummary}.`,
          );
          router.push("/my-blogs");
        }
        router.refresh();
      }
      catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to submit blog post.",
        );
      }
    });
  }

  if (profile === null) {
    return (
      <div className="py-12">
        <Card className="mx-auto max-w-xl">
          <CardHeader>
            <CardTitle>Sign in required</CardTitle>
            <CardDescription>
              Please sign in on the User Login page to create a blog post.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (profile !== undefined && !canUpload) {
    return (
      <div className="py-12">
        <Card className="mx-auto max-w-xl border-destructive/40">
          <CardHeader>
            <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="size-6" />
            </div>
            <CardTitle>Blog Upload Disabled</CardTitle>
            <CardDescription>
              The administrator has currently disabled blog uploading for your
              account. Please contact an administrator if you need access.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="py-12">
      <div className="mb-12 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          {isAdmin ? "Create & Publish Post" : "Create Blog for Review"}
        </h1>
        <p className="pt-4 text-xl text-muted-foreground">
          {isAdmin
            ? "Publish immediately or send to review with AVIF image optimization"
            : "Submit your blog post to the Admin for review and publishing"}
        </p>
      </div>

      <Card className="mx-auto w-full max-w-xl">
        <CardHeader>
          <CardTitle>
            {isAdmin ? "Create Blog Article" : "Push Blog to Review"}
          </CardTitle>
          <CardDescription>
            Target limit:
            {" "}
            <strong>{formatBytes(maxUploadSizeBytes)}</strong>
            {" "}
            · Max dimensions:
            {" "}
            {maxImageWidth}
            ×
            {maxImageHeight}
            px · Format:
            {" "}
            <strong>AVIF</strong>
            {" "}
            (Q
            {avifQuality}
            ). Images beyond the size limit are automatically compressed to AVIF
            to fit.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <FieldGroup className="gap-y-4">
              <Controller
                name="title"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>Title</FieldLabel>
                    <Input
                      aria-invalid={fieldState.invalid}
                      placeholder="Super cool title"
                      {...field}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="content"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>Content</FieldLabel>
                    <Textarea
                      aria-invalid={fieldState.invalid}
                      placeholder="Write your blog content..."
                      rows={6}
                      {...field}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="image"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel className="flex items-center gap-2">
                      <ImagePlus className="size-4" />
                      Cover Image (any format — converted to AVIF, max
                      {" "}
                      {formatBytes(maxUploadSizeBytes)}
                      )
                    </FieldLabel>
                    <Input
                      aria-invalid={fieldState.invalid || Boolean(fileError)}
                      type="file"
                      accept={ALLOWED_IMAGE_ACCEPT}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) {
                          setSelectedFile(null);
                          setFileError(null);
                          setWillAutoCompress(false);
                          field.onChange(undefined);
                          return;
                        }

                        if (file.type && !file.type.startsWith("image/")) {
                          const err = "Please select a valid image file.";
                          setFileError(err);
                          setSelectedFile(null);
                          setWillAutoCompress(false);
                          field.onChange(undefined);
                          toast.error(err);
                          return;
                        }

                        setFileError(null);
                        setWillAutoCompress(file.size > maxUploadSizeBytes);
                        setSelectedFile(file);
                        field.onChange(file);
                      }}
                    />
                    {willAutoCompress && selectedFile && (
                      <p className="flex items-center gap-1.5 rounded-md bg-amber-500/10 p-2.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                        <Info className="size-4 shrink-0" />
                        Image (
                        {formatBytes(selectedFile.size)}
                        ) exceeds your target limit of
                        {" "}
                        {formatBytes(maxUploadSizeBytes)}
                        . It will be automatically compressed to AVIF to fit
                        during upload.
                      </p>
                    )}
                    {fileError && (
                      <p className="text-sm font-medium text-destructive">
                        {fileError}
                      </p>
                    )}
                    {fieldState.invalid && !fileError && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                    {previewUrl && selectedFile && (
                      <div className="mt-3 overflow-hidden rounded-lg border">
                        <img
                          src={previewUrl}
                          alt="Selected cover preview"
                          className="h-48 w-full object-cover"
                        />
                        <div className="flex items-center justify-between bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                          <span className="truncate">{selectedFile.name}</span>
                          <span>{formatBytes(selectedFile.size)}</span>
                        </div>
                      </div>
                    )}
                  </Field>
                )}
              />

              {isAdmin && (
                <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={publishNow}
                    onChange={e => setPublishNow(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  <span>Publish immediately (uncheck to push to review)</span>
                </label>
              )}

              <Button disabled={isPending || Boolean(fileError)}>
                {isPending
                  ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Compressing to AVIF &amp; uploading...</span>
                      </>
                    )
                  : (
                      <span>
                        {isAdmin && publishNow
                          ? "Publish Post"
                          : "Push to Review"}
                      </span>
                    )}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
