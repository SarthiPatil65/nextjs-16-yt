"use client";

import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pencil,
  PenTool,
  Share2,
  X,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import type { Id } from "@/convex/_generated/dataModel";

import { revalidateBlogCacheAction } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import {
  ALLOWED_IMAGE_ACCEPT,
  FALLBACK_BLOG_IMAGE,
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
  wasCompressedToFit?: boolean;
  error?: string;
};

export default function MyBlogsPage() {
  const profile = useQuery(api.users.getCurrentProfile);
  const myPosts = useQuery(
    api.posts.getMyPosts,
    profile
      ? {}
      : "skip",
  );
  const updateMyPost = useMutation(api.posts.updateMyPost);

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [isSaving, startSaving] = useTransition();

  const isAdmin = Boolean(profile?.permissions?.isAdmin);

  function startEditing(post: {
    _id: Id<"posts">;
    title: string;
    body: string;
  }) {
    setEditingPostId(post._id);
    setEditTitle(post.title);
    setEditBody(post.body);
    setEditFile(null);
  }

  function cancelEditing() {
    setEditingPostId(null);
    setEditTitle("");
    setEditBody("");
    setEditFile(null);
  }

  function handleSave(
    event: React.FormEvent<HTMLFormElement>,
    postId: Id<"posts">,
  ) {
    event.preventDefault();
    startSaving(async () => {
      try {
        let imagePayload: {
          imageKey?: string;
          imageUrl?: string;
          imageFormat?: string;
          imageSizeBytes?: number;
          imageWidth?: number;
          imageHeight?: number;
          storageProvider?: "rustfs";
        } = {};

        if (editFile) {
          const formData = new FormData();
          formData.append("file", editFile);

          const uploadRes = await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });
          const uploadResult = (await uploadRes.json()) as UploadApiResponse;
          if (!uploadRes.ok || uploadResult.error || !uploadResult.imageKey || !uploadResult.imageUrl) {
            toast.error(uploadResult.error ?? "Failed to upload replacement image.");
            return;
          }

          imagePayload = {
            imageKey: uploadResult.imageKey,
            imageUrl: uploadResult.imageUrl,
            imageFormat: uploadResult.format,
            imageSizeBytes: uploadResult.sizeBytes,
            imageWidth: uploadResult.width,
            imageHeight: uploadResult.height,
            storageProvider: "rustfs",
          };

          if (uploadResult.wasCompressedToFit) {
            toast.info(
              `Image compressed to ${formatBytes(uploadResult.sizeBytes)} AVIF.`,
            );
          }
        }

        const result = await updateMyPost({
          postId,
          title: editTitle,
          body: editBody,
          ...imagePayload,
        });

        await revalidateBlogCacheAction();
        toast.success(
          result.needsReview
            ? "Blog updated and sent back to Admin review."
            : "Blog updated successfully!",
        );
        cancelEditing();
      }
      catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to update blog post.",
        );
      }
    });
  }

  if (profile === undefined || (profile && myPosts === undefined)) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="py-12">
        <Card className="mx-auto max-w-xl">
          <CardHeader>
            <CardTitle>Sign in required</CardTitle>
            <CardDescription>
              Please sign in to view and edit your blog posts.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (!isAdmin && profile.requireLoginApproval) {
    return (
      <div className="py-12">
        <Card className="mx-auto max-w-xl border-amber-500/40">
          <CardHeader>
            <CardTitle>Login Approval Required</CardTitle>
            <CardDescription>
              Your login request is waiting for admin approval. Open your
              Account page to track approval status.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/account" className={buttonVariants()}>
              Go to Account Status
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight">My Blogs</h1>
          <p className="mt-1 text-muted-foreground">
            View all your blog posts, track review status, and edit them anytime.
            {!isAdmin
              && " Edited posts are automatically sent back to Admin review."}
          </p>
        </div>

        <Link href="/create" className={buttonVariants()}>
          <PenTool className="size-4" />
          Write New Blog
        </Link>
      </div>

      {!myPosts || myPosts.length === 0
        ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <PenTool className="size-10 text-muted-foreground" />
                <p className="text-lg font-medium">No blog posts yet</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Write your first blog article and push it to the Admin for
                  review.
                </p>
                <Link
                  href="/create"
                  className={buttonVariants({ className: "mt-2" })}
                >
                  Write Your First Blog
                </Link>
              </CardContent>
            </Card>
          )
        : (
            <div className="space-y-6">
              {myPosts.map((post) => {
                const isEditing = editingPostId === post._id;
                const status
                  = post.reviewStatus
                    ?? (post.published === false
                      ? "pending_review"
                      : "approved");

                return (
                  <Card key={post._id} className="overflow-hidden">
                    <div className="grid gap-0 md:grid-cols-4">
                      <div className="relative h-48 w-full md:h-auto">
                        <Image
                          src={post.imageUrl ?? FALLBACK_BLOG_IMAGE}
                          alt={post.title}
                          fill
                          sizes="(max-width: 768px) 100vw, 250px"
                          className="object-cover"
                        />
                      </div>

                      <div className="p-6 md:col-span-3">
                        {isEditing
                          ? (
                              <form
                                onSubmit={e => handleSave(e, post._id)}
                                className="space-y-4"
                              >
                                <FieldGroup className="gap-y-4">
                                  <Field>
                                    <FieldLabel>Title</FieldLabel>
                                    <Input
                                      value={editTitle}
                                      onChange={e => setEditTitle(e.target.value)}
                                      required
                                      minLength={3}
                                      maxLength={100}
                                    />
                                  </Field>

                                  <Field>
                                    <FieldLabel>Content</FieldLabel>
                                    <Textarea
                                      value={editBody}
                                      onChange={e => setEditBody(e.target.value)}
                                      rows={6}
                                      required
                                      minLength={10}
                                    />
                                  </Field>

                                  <Field>
                                    <FieldLabel className="flex items-center gap-2">
                                      <ImagePlus className="size-4" />
                                      Replace Cover Image (optional — any format,
                                      converted to AVIF)
                                    </FieldLabel>
                                    <Input
                                      type="file"
                                      accept={ALLOWED_IMAGE_ACCEPT}
                                      onChange={(e) => {
                                        const file = e.target.files?.[0] ?? null;
                                        if (
                                          file
                                          && file.type
                                          && !file.type.startsWith("image/")
                                        ) {
                                          toast.error(
                                            "Please select a valid image file.",
                                          );
                                          return;
                                        }
                                        setEditFile(file);
                                      }}
                                    />
                                  </Field>
                                </FieldGroup>

                                <div className="flex flex-wrap gap-2">
                                  <Button type="submit" disabled={isSaving}>
                                    {isSaving
                                      ? (
                                          <>
                                            <Loader2 className="size-4 animate-spin" />
                                            Saving...
                                          </>
                                        )
                                      : isAdmin
                                        ? (
                                            "Save Changes"
                                          )
                                        : (
                                            "Save & Push to Review"
                                          )}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    onClick={cancelEditing}
                                  >
                                    <X className="size-4" />
                                    Cancel
                                  </Button>
                                </div>
                              </form>
                            )
                          : (
                              <div className="space-y-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="space-y-1.5">
                                    <h2 className="text-2xl font-bold">
                                      {post.title}
                                    </h2>
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                      <span
                                        className={
                                          status === "approved"
                                            ? "inline-flex items-center gap-1 rounded-full bg-green-500/15 px-2.5 py-0.5 font-medium text-green-700 dark:text-green-400"
                                            : status === "rejected"
                                              ? "inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-0.5 font-medium text-destructive"
                                              : "inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-medium text-amber-700 dark:text-amber-400"
                                        }
                                      >
                                        {status === "approved"
                                          ? <CheckCircle2 className="size-3" />
                                          : status === "rejected"
                                            ? <XCircle className="size-3" />
                                            : <Clock className="size-3" />}
                                        {status === "approved"
                                          ? "Approved & Published"
                                          : status === "rejected"
                                            ? "Rejected"
                                            : "Pending Admin Review"}
                                      </span>

                                      {status === "approved" && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                                          <Share2 className="size-3" />
                                          Sharing:
                                          {" "}
                                          {post.sharingEnabled === true
                                            ? "Enabled"
                                            : "Disabled"}
                                        </span>
                                      )}

                                      {post.imageFormat && (
                                        <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground uppercase">
                                          {post.imageFormat}
                                          {post.imageWidth && post.imageHeight
                                            ? ` · ${post.imageWidth}×${post.imageHeight}`
                                            : ""}
                                          {post.imageSizeBytes
                                            ? ` · ${formatBytes(post.imageSizeBytes)}`
                                            : ""}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <p className="line-clamp-3 text-sm text-muted-foreground">
                                  {post.body}
                                </p>

                                {post.adminReviewNote && (
                                  <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-foreground/80 italic">
                                    Admin note:
                                    {" "}
                                    {post.adminReviewNote}
                                  </p>
                                )}

                                <div className="flex flex-wrap gap-2 pt-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => startEditing(post)}
                                  >
                                    <Pencil className="size-3.5" />
                                    Edit Blog
                                  </Button>
                                  {status === "approved" && (
                                    <Link
                                      href={`/blog/${post._id}`}
                                      className={buttonVariants({
                                        size: "sm",
                                        variant: "ghost",
                                      })}
                                    >
                                      <ExternalLink className="size-3.5" />
                                      View Live Post
                                    </Link>
                                  )}
                                </div>
                              </div>
                            )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
    </div>
  );
}
