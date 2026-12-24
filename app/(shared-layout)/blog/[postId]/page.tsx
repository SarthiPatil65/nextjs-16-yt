import type { Metadata } from "next";

import { fetchQuery, preloadQuery } from "convex/nextjs";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import type { Id } from "@/convex/_generated/dataModel";

import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { BlogImage } from "@/components/web/blog-image";
import { CommentSection } from "@/components/web/comment-section";
import { PostPresence } from "@/components/web/post-presence";
import { ShareButton } from "@/components/web/share-button";
import { api } from "@/convex/_generated/api";
import { getToken } from "@/lib/auth-server";
import { formatBytes } from "@/lib/image-config";

type PostIdRouteProps = {
  params: Promise<{
    postId: Id<"posts">;
  }>;
};

export async function generateMetadata({
  params,
}: PostIdRouteProps): Promise<Metadata> {
  const { postId } = await params;

  const post = await fetchQuery(api.posts.getPostById, { postId });

  if (!post) {
    return {
      title: "Post not found",
    };
  }

  return {
    title: post.title,
    description: post.body,
    authors: [
      { name: post.authorName ?? "NextPro Author" },
    ],
  };
}

export default async function PostIdRoute({ params }: PostIdRouteProps) {
  const { postId } = await params;

  const token = await getToken();

  const [post, preloadedComments, userId, profile] = await Promise.all([
    fetchQuery(api.posts.getPostById, { postId }),
    preloadQuery(api.comments.getCommentsByPostId, {
      postId,
    }),
    token
      ? fetchQuery(api.presence.getUserId, {}, { token })
      : Promise.resolve(undefined),
    token
      ? fetchQuery(api.users.getCurrentProfile, {}, { token })
      : Promise.resolve(null),
  ]);

  if (!post || (post.published === false && !profile?.permissions.isAdmin)) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-4xl font-extrabold text-destructive">
          No post found
        </h1>
        <Link
          className={buttonVariants({ variant: "outline", className: "mt-6" })}
          href="/blog"
        >
          Back to blog
        </Link>
      </div>
    );
  }

  return (
    <div className="relative mx-auto max-w-3xl animate-in px-4 py-8 duration-500 fade-in">
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link
          className={buttonVariants({ variant: "outline" })}
          href="/blog"
        >
          <ArrowLeft className="size-4" />
          Back to blog
        </Link>

        <ShareButton
          title={post.title}
          postId={post._id}
          sharingEnabled={post.sharingEnabled === true}
        />
      </div>

      <div className="relative mb-8 aspect-16/10 w-full overflow-hidden rounded-xl shadow-sm">
        <BlogImage
          src={post.imageUrl}
          alt={post.title}
          variant="hero"
          priority
          className="transition-transform duration-500 hover:scale-105"
        />
      </div>

      <div className="flex flex-col space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">
            {post.title}
          </h1>
          {post.published === false && (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              Draft
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <p>
            Posted on:
            {" "}
            {new Date(post._creationTime).toLocaleDateString("en-US")}
          </p>
          {post.authorName && (
            <p>
              by
              {" "}
              <span className="font-medium text-foreground">
                {post.authorName}
              </span>
            </p>
          )}
          {post.imageFormat && (
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs uppercase">
              {post.imageFormat}
              {post.imageWidth && post.imageHeight
                ? ` · ${post.imageWidth}×${post.imageHeight}`
                : ""}
              {post.imageSizeBytes
                ? ` · ${formatBytes(post.imageSizeBytes)}`
                : ""}
            </span>
          )}
          {userId && <PostPresence roomId={post._id} userId={userId} />}
        </div>
      </div>

      <Separator className="my-8" />

      <p className="text-lg leading-relaxed whitespace-pre-wrap text-foreground/90">
        {post.body}
      </p>

      <Separator className="my-8" />

      <CommentSection preloadedComments={preloadedComments} />
    </div>
  );
}
