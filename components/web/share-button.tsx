"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { Check, Loader2, Lock, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import type { Id } from "@/convex/_generated/dataModel";

import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

type ShareButtonProps = {
  title: string;
  postId: Id<"posts">;
  sharingEnabled?: boolean;
};

export function ShareButton({
  title,
  postId,
  sharingEnabled = true,
}: ShareButtonProps) {
  const { isAuthenticated } = useConvexAuth();
  const profile = useQuery(
    api.users.getCurrentProfile,
    isAuthenticated
      ? {}
      : "skip",
  );
  const authorizeShare = useMutation(api.posts.authorizePostShare);
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);

  const isAdmin = Boolean(profile?.permissions?.isAdmin);
  const canShare = isAdmin || sharingEnabled;

  async function handleShare() {
    if (!canShare) {
      toast.error(
        "The administrator has not enabled sharing for this blog post.",
      );
      return;
    }

    setChecking(true);
    try {
      if (isAuthenticated) {
        await authorizeShare({ postId });
      }

      const shareUrl
        = typeof window !== "undefined"
          ? `${window.location.origin}/blog/${postId}`
          : "";

      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title,
          url: shareUrl,
        });
        toast.success("Post shared successfully");
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        toast.success("Post link copied to clipboard");
        setTimeout(setCopied, 2000, false);
        return;
      }

      toast.info(`Share link: ${shareUrl}`);
    }
    catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to share this post right now.",
      );
    }
    finally {
      setChecking(false);
    }
  }

  if (!canShare) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled
        title={
          !sharingEnabled
            ? "Sharing not enabled for this blog post"
            : "Sharing disabled for your account"
        }
      >
        <Lock className="size-4" />
        Sharing disabled
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={checking}
      onClick={handleShare}
    >
      {checking
        ? <Loader2 className="size-4 animate-spin" />
        : copied
          ? <Check className="size-4 text-green-600" />
          : <Share2 className="size-4" />}
      {copied ? "Link copied" : "Share"}
    </Button>
  );
}
