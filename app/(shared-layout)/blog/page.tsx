import type { Metadata } from "next";

import { fetchQuery } from "convex/nextjs";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BlogImage } from "@/components/web/blog-image";
import { api } from "@/convex/_generated/api";

export const metadata: Metadata = {
  title: "Blog | Next.js 16 Tutorial",
  description: "Read our latest articles and insights.",
  category: "Web development",
  authors: [
    { name: "Jan marshal" },
  ],
};

export default function BlogPage() {
  return (
    <div className="py-12">
      <div className="pb-12 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Our Blog
        </h1>
        <p className="mx-auto max-w-2xl pt-4 text-xl text-muted-foreground">
          Insights, thoughts, and trends from our team.
        </p>
      </div>

      <Suspense fallback={<SkeletonLoadingUi />}>
        <LoadBlogList />
      </Suspense>
    </div>
  );
}

async function LoadBlogList() {
  "use cache";
  cacheLife("hours");
  cacheTag("blog");
  const data = await fetchQuery(api.posts.getPosts);

  if (!data || data.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-12 text-center">
        <p className="text-lg font-medium">No blog posts published yet</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Check back soon or create the first article.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {data.map(post => (
        <Card
          key={post._id}
          className="flex h-full flex-col overflow-hidden pt-0"
        >
          <div className="relative h-48 w-full shrink-0 overflow-hidden">
            <BlogImage
              src={post.imageUrl}
              alt={post.title}
              variant="card"
              className="rounded-t-lg transition-transform duration-300 hover:scale-105"
            />
          </div>

          <CardContent className="flex flex-1 flex-col">
            <Link href={`/blog/${post._id}`}>
              <h2 className="line-clamp-2 min-h-16 text-2xl leading-tight font-bold hover:text-primary">
                {post.title}
              </h2>
            </Link>
            <p className="mt-2 line-clamp-3 flex-1 text-muted-foreground">
              {post.body}
            </p>
          </CardContent>
          <CardFooter className="mt-auto">
            <Link
              className={buttonVariants({
                className: "w-full",
              })}
              href={`/blog/${post._id}`}
            >
              Read more
            </Link>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

function SkeletonLoadingUi() {
  return (
    <div className="grid gap-6 md:grid-cols-3 lg:grid-cols-3">
      {["skeleton-1", "skeleton-2", "skeleton-3"].map(id => (
        <div className="flex flex-col space-y-3" key={id}>
          <Skeleton className="h-48 w-full rounded-xl" />
          <div className="flex flex-col space-y-2">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
