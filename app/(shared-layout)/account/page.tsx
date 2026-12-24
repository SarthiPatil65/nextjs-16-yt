"use client";

import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  PenTool,
  Share2,
  Shield,
  User,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";
import { formatBytes, IMAGE_SIZE_PRESETS } from "@/lib/image-config";

export default function AccountPage() {
  const router = useRouter();
  const profile = useQuery(api.users.getCurrentProfile);
  const needsLoginApproval = Boolean(
    profile && !profile.permissions.isAdmin && profile.requireLoginApproval,
  );
  const createLoginRequest = useMutation(api.loginRequests.createLoginRequest);
  const latestLoginRequest = useQuery(
    api.loginRequests.getMyLatestLoginRequest,
    needsLoginApproval
      ? {}
      : "skip",
  );
  const requestedRef = useRef(false);

  const myPosts = useQuery(
    api.posts.getMyPosts,
    profile && !needsLoginApproval
      ? {}
      : "skip",
  );
  const updateMyProfile = useMutation(api.users.updateMyProfile);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, startChangePassword] = useTransition();

  useEffect(() => {
    if (profile) {
      setName(profile.name ?? "");
      setBio(profile.bio ?? "");
      setAvatarUrl(profile.avatarUrl ?? "");
    }
  }, [profile]);

  // Automatically submit a login request to Admin when an Admin-created user logs in
  useEffect(() => {
    if (needsLoginApproval && !requestedRef.current) {
      requestedRef.current = true;
      void createLoginRequest().catch(() => {
        requestedRef.current = false;
      });
    }
  }, [needsLoginApproval, createLoginRequest]);

  function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      try {
        await updateMyProfile({
          name,
          bio,
          avatarUrl,
        });
        toast.success("Profile updated successfully");
      }
      catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to update profile",
        );
      }
    });
  }

  function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password do not match.");
      return;
    }

    startChangePassword(async () => {
      try {
        const result = await authClient.changePassword({
          currentPassword,
          newPassword,
          revokeOtherSessions: false,
        });

        if (result.error) {
          toast.error(result.error.message ?? "Failed to change password.");
          return;
        }

        toast.success("Password changed successfully!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
      catch {
        toast.error("Unable to change password right now.");
      }
    });
  }

  if (profile === undefined) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (profile === null) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-bold">
          Please sign in to view your account
        </h1>
      </div>
    );
  }

  if (needsLoginApproval) {
    const isRejected = latestLoginRequest?.status === "rejected";
    return (
      <div className="mx-auto max-w-lg py-16">
        <Card
          className={
            isRejected
              ? "border-destructive/40 shadow-lg"
              : "border-amber-500/40 shadow-lg"
          }
        >
          <CardHeader className="text-center">
            <div
              className={
                isRejected
                  ? "mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-destructive/15 text-destructive"
                  : "mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400"
              }
            >
              {isRejected
                ? <XCircle className="size-8" />
                : <Clock className="size-8" />}
            </div>
            <CardTitle className="text-2xl font-bold">
              {isRejected
                ? "Login Request Declined"
                : "Login Request Sent to Admin"}
            </CardTitle>
            <CardDescription>
              {isRejected
                ? "The administrator declined your login request."
                : "Your login request is waiting for admin approval. As soon as the admin approves, your profile and blog details will appear here automatically."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4 text-center">
            {latestLoginRequest?.adminNote && (
              <p className="rounded-md bg-muted px-3 py-2 text-xs text-foreground/80 italic">
                Admin note:
                {" "}
                {latestLoginRequest.adminNote}
              </p>
            )}
            <Button
              variant="outline"
              onClick={() =>
                authClient.signOut({
                  fetchOptions: {
                    onSuccess: () => {
                      router.push("/user/login");
                      router.refresh();
                    },
                  },
                })}
            >
              Sign Out
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-12">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight">
          Account Settings
        </h1>
        <p className="mt-2 text-muted-foreground">
          Manage your profile information, change your password, track your
          submitted blogs, and view your image upload limits.
        </p>
      </div>

      {profile.isSynced
        && !profile.profileCompleted
        && !profile.permissions.isAdmin && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              Complete Your Profile Setup
            </CardTitle>
            <CardDescription>
              Welcome! Update your display name, avatar, and bio below, then
              click
              {" "}
              <strong>Save Changes</strong>
              {" "}
              to finish setup.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <Avatar className="size-16">
            <AvatarImage
              src={avatarUrl || `https://avatar.vercel.sh/${profile.name}`}
              alt={profile.name}
            />
            <AvatarFallback>
              {profile.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CardTitle>{profile.name}</CardTitle>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary capitalize">
                {profile.role === "admin"
                  ? <Shield className="size-3" />
                  : <User className="size-3" />}
                {profile.role}
              </span>
            </div>
            <CardDescription>{profile.email}</CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSave}>
            <FieldGroup className="gap-y-4">
              <Field>
                <FieldLabel>Display Name</FieldLabel>
                <Input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Your display name"
                  required
                  minLength={2}
                  maxLength={50}
                />
              </Field>

              <Field>
                <FieldLabel>Email Address</FieldLabel>
                <Input value={profile.email} disabled />
              </Field>

              <Field>
                <FieldLabel>Avatar URL (optional)</FieldLabel>
                <Input
                  type="url"
                  value={avatarUrl}
                  onChange={e => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/avatar.avif"
                />
              </Field>

              <Field>
                <FieldLabel>Bio (optional)</FieldLabel>
                <Textarea
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  placeholder="Tell readers a bit about yourself..."
                  rows={3}
                  maxLength={300}
                />
              </Field>

              <Button disabled={isPending}>
                {isPending
                  ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    )
                  : (
                      <span>Save Changes</span>
                    )}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="size-5 text-primary" />
            Change Password
          </CardTitle>
          <CardDescription>
            Update your account password anytime. Use at least 8 characters.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword}>
            <FieldGroup className="gap-y-4">
              <Field>
                <FieldLabel>Current Password</FieldLabel>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  required
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel>New Password</FieldLabel>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    required
                    minLength={8}
                    maxLength={64}
                  />
                </Field>

                <Field>
                  <FieldLabel>Confirm New Password</FieldLabel>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    required
                    minLength={8}
                    maxLength={64}
                  />
                </Field>
              </div>

              <Button disabled={isChangingPassword}>
                {isChangingPassword
                  ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Updating password...</span>
                      </>
                    )
                  : (
                      <span>Change Password</span>
                    )}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account Permissions</CardTitle>
          <CardDescription>
            Permissions are enforced across both the interface and backend APIs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <PermissionRow
            label="Account Status"
            description="Determines whether you can create posts and comments."
            allowed={profile.permissions.isActive}
          />
          <Separator />
          <PermissionRow
            label="Write & Push Blogs to Review"
            description="Every approved user can write blogs and push them to Admin review."
            allowed={profile.permissions.isActive}
          />
          <Separator />
          <PermissionRow
            label="Blog Sharing"
            description="Granted individually by the Admin when approving each blog post."
            allowed={true}
          />
          <Separator />
          <PermissionRow
            label="Administrator Access"
            description="Allows managing users, site permissions, and image settings."
            allowed={profile.permissions.isAdmin}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="size-5 text-primary" />
            Your Image Upload Limits
          </CardTitle>
          <CardDescription>
            Configured individually for your account by the administrator. Any
            image format is converted to AVIF and compressed if over the limit.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border p-3.5">
            <p className="text-xs text-muted-foreground">Max Upload Size</p>
            <p className="mt-1 text-lg font-bold">
              {formatBytes(profile.settings.maxImageUploadSizeBytes)}
            </p>
          </div>
          <div className="rounded-lg border p-3.5">
            <p className="text-xs text-muted-foreground">Size Preset</p>
            <p className="mt-1 text-lg font-bold">
              {IMAGE_SIZE_PRESETS[profile.settings.imagePreset].label}
            </p>
          </div>
          <div className="rounded-lg border p-3.5">
            <p className="text-xs text-muted-foreground">Max Dimensions</p>
            <p className="mt-1 text-lg font-bold">
              {profile.settings.maxImageWidth}
              ×
              {profile.settings.maxImageHeight}
            </p>
          </div>
          <div className="rounded-lg border p-3.5">
            <p className="text-xs text-muted-foreground">AVIF Quality</p>
            <p className="mt-1 text-lg font-bold">
              Q
              {profile.settings.avifQuality}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <PenTool className="size-5 text-primary" />
              My Submitted Blogs
            </CardTitle>
            <CardDescription>
              Track review status and sharing permission for every blog you
              submitted.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/my-blogs"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View &amp; Edit My Blogs
            </Link>
            {profile.permissions.canUploadBlogs && (
              <Link href="/create" className={buttonVariants({ size: "sm" })}>
                <PenTool className="size-4" />
                New Blog
              </Link>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!myPosts || myPosts.length === 0
            ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  You haven&apos;t submitted any blogs yet.
                </p>
              )
            : (
                myPosts.map((post) => {
                  const status
                    = post.reviewStatus
                      ?? (post.published === false
                        ? "pending_review"
                        : "approved");
                  return (
                    <div
                      key={post._id}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold">{post.title}</p>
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
                        </div>
                        {post.adminReviewNote && (
                          <p className="pt-1 text-xs text-muted-foreground italic">
                            Admin note:
                            {" "}
                            {post.adminReviewNote}
                          </p>
                        )}
                      </div>
                      {status === "approved" && (
                        <Link
                          href={`/blog/${post._id}`}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          View Post
                        </Link>
                      )}
                    </div>
                  );
                })
              )}
        </CardContent>
      </Card>
    </div>
  );
}

function PermissionRow({
  label,
  description,
  allowed,
}: {
  label: string;
  description: string;
  allowed: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <span
        className={
          allowed
            ? "inline-flex items-center gap-1 rounded-full bg-green-500/15 px-3 py-1 text-xs font-medium text-green-700 dark:text-green-400"
            : "inline-flex items-center gap-1 rounded-full bg-destructive/15 px-3 py-1 text-xs font-medium text-destructive"
        }
      >
        {allowed
          ? <CheckCircle2 className="size-3.5" />
          : <XCircle className="size-3.5" />}
        {allowed ? "Allowed" : "Restricted"}
      </span>
    </div>
  );
}
