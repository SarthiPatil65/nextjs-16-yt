"use client";

import type { Preloaded } from "convex/react";
import type z from "zod";

import { zodResolver } from "@hookform/resolvers/zod";
import { useConvexAuth, useMutation, usePreloadedQuery } from "convex/react";
import { Loader2, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Id } from "@/convex/_generated/dataModel";

import { commentSchema } from "@/app/schemas/comment";
import { api } from "@/convex/_generated/api";

import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button, buttonVariants } from "../ui/button";
import { Card, CardContent, CardHeader } from "../ui/card";
import { Field, FieldError, FieldLabel } from "../ui/field";
import { Separator } from "../ui/separator";
import { Textarea } from "../ui/textarea";

export function CommentSection(props: {
  preloadedComments: Preloaded<typeof api.comments.getCommentsByPostId>;
}) {
  const params = useParams<{ postId: Id<"posts"> }>();
  const { isAuthenticated } = useConvexAuth();
  const data = usePreloadedQuery(props.preloadedComments);
  const [isPending, startTransition] = useTransition();

  const createComment = useMutation(api.comments.createComment);
  const form = useForm({
    resolver: zodResolver(commentSchema),
    defaultValues: {
      body: "",
      postId: params.postId,
    },
  });

  async function onSubmit(data: z.infer<typeof commentSchema>) {
    startTransition(async () => {
      try {
        await createComment(data);
        form.reset();
        toast.success("Comment posted");
      }
      catch {
        toast.error("Failed to create post");
      }
    });
  }

  if (data === undefined) {
    return <p>loading...</p>;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 border-b">
        <MessageSquare className="size-5" />
        <h2 className="text-xl font-bold">
          {data.length}
          {" "}
          Comments
        </h2>
      </CardHeader>
      <CardContent className="space-y-8">
        {isAuthenticated
          ? (
              <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
                <Controller
                  name="body"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field>
                      <FieldLabel>Comment</FieldLabel>
                      <Textarea
                        aria-invalid={fieldState.invalid}
                        placeholder="Share your thoughts"
                        {...field}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Button disabled={isPending}>
                  {isPending
                    ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Loading...</span>
                        </>
                      )
                    : (
                        <span>Comment</span>
                      )}
                </Button>
              </form>
            )
          : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/30 p-4 text-sm">
                <p className="text-muted-foreground">
                  Sign in to share your thoughts and post a comment.
                </p>
                <Link
                  href="/user/login"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  User Login
                </Link>
              </div>
            )}

        {data?.length > 0 && <Separator />}

        <section className="space-y-6">
          {data?.map(comment => (
            <div key={comment._id} className="flex gap-4">
              <Avatar className="size-10 shrink-0">
                <AvatarImage
                  src={`https://avatar.vercel.sh/${comment.authorName}`}
                  alt={comment.authorName}
                />
                <AvatarFallback>
                  {comment.authorName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">{comment.authorName}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(comment._creationTime).toLocaleDateString(
                      "en-US",
                    )}
                  </p>
                </div>

                <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
                  {comment.body}
                </p>
              </div>
            </div>
          ))}
        </section>
      </CardContent>
    </Card>
  );
}
