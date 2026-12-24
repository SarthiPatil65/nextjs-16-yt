"use client";

import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  PenTool,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { Fragment, useState, useTransition } from "react";
import { toast } from "sonner";

import type { AdminManagedUser } from "@/components/web/user-settings-editor";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { UserSettingsEditor } from "@/components/web/user-settings-editor";
import { api } from "@/convex/_generated/api";
import { formatBytes } from "@/lib/image-config";

export default function AdminDashboardPage() {
  const profile = useQuery(api.users.getCurrentProfile);
  const isAdmin = Boolean(profile?.permissions?.isAdmin);

  const stats = useQuery(
    api.users.getAdminOverviewStats,
    isAdmin
      ? {}
      : "skip",
  );
  const users = useQuery(
    api.users.listUsersForAdmin,
    isAdmin
      ? {}
      : "skip",
  );
  const accountRequests = useQuery(
    api.accountRequests.listAccountRequests,
    isAdmin
      ? {}
      : "skip",
  );
  const loginRequests = useQuery(
    api.loginRequests.listLoginRequests,
    isAdmin
      ? {}
      : "skip",
  );
  const posts = useQuery(
    api.posts.getPostsForAdmin,
    isAdmin
      ? {}
      : "skip",
  );

  const updateUserPermissions = useMutation(
    api.users.adminUpdateUserPermissions,
  );
  const updateAccountRequestStatus = useMutation(
    api.accountRequests.updateAccountRequestStatus,
  );
  const reviewLoginRequest = useMutation(api.loginRequests.reviewLoginRequest);
  const togglePublishPost = useMutation(api.posts.togglePublishPost);
  const reviewPost = useMutation(api.posts.reviewPost);
  const togglePostSharing = useMutation(api.posts.togglePostSharing);
  const deletePost = useMutation(api.posts.deletePost);
  const deleteUser = useMutation(api.users.adminDeleteUser);

  const [configuringUserId, setConfiguringUserId] = useState<string | null>(
    null,
  );
  const [requestNotes, setRequestNotes] = useState<Record<string, string>>({});

  const [reviewingPostId, setReviewingPostId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewSharingEnabled, setReviewSharingEnabled] = useState(true);

  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isCreatingUser, startCreateUser] = useTransition();

  function handleCreateUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    startCreateUser(async () => {
      try {
        const response = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newUsername.trim(),
            email: newEmail.trim().toLowerCase(),
            password: newPassword,
          }),
        });

        const body = (await response.json()) as { error?: string };
        if (!response.ok || body.error) {
          toast.error(body.error ?? "Failed to create user account.");
          return;
        }

        toast.success(`User "${newUsername.trim()}" created successfully!`);
        setNewUsername("");
        setNewEmail("");
        setNewPassword("");
      }
      catch {
        toast.error("Network error while creating user account.");
      }
    });
  }

  const pendingRequestCount
    = accountRequests?.filter(r => r.status === "pending").length ?? 0;

  const pendingLoginRequestCount
    = loginRequests?.filter(r => r.status === "pending").length ?? 0;

  const [loginRequestNotes, setLoginRequestNotes] = useState<
    Record<string, string>
  >({});

  async function handleReviewLoginRequest(
    requestId: Id<"loginRequests">,
    decision: "approved" | "rejected",
  ) {
    try {
      await reviewLoginRequest({
        requestId,
        decision,
        adminNote: loginRequestNotes[requestId] ?? "",
      });
      toast.success(
        decision === "approved"
          ? "Login approved! User can now view their profile and blogs."
          : "Login request rejected.",
      );
    }
    catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to review login request",
      );
    }
  }

  const pendingBlogPosts
    = posts?.filter(
      post =>
        post.reviewStatus === "pending_review"
        || (post.reviewStatus === undefined && post.published === false),
    ) ?? [];

  async function handleUserQuickUpdate(params: {
    profileId: Id<"userProfiles">;
    role: "admin" | "user";
    isActive: boolean;
  }) {
    try {
      await updateUserPermissions({
        ...params,
        canUploadBlogs: true,
        canShareBlogs: true,
      });
      toast.success("User updated");
    }
    catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update user",
      );
    }
  }

  async function handleDecisionRequest(
    requestId: Id<"accountRequests">,
    status: "approved" | "rejected",
  ) {
    try {
      await updateAccountRequestStatus({
        requestId,
        status,
        adminNote: requestNotes[requestId] ?? "",
      });
      toast.success(
        status === "approved"
          ? "Request accepted! The user can now set up their own password & profile."
          : "Request declined.",
      );
    }
    catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update request",
      );
    }
  }

  async function handleReviewPost(
    postId: Id<"posts">,
    decision: "approved" | "rejected",
  ) {
    try {
      await reviewPost({
        postId,
        decision,
        sharingEnabled: decision === "approved" && reviewSharingEnabled,
        adminReviewNote: reviewNote,
      });
      await revalidateBlogCacheAction();
      toast.success(
        decision === "approved"
          ? `Blog approved & published! Sharing: ${reviewSharingEnabled ? "Enabled" : "Disabled"}.`
          : "Blog rejected with feedback for the author.",
      );
      setReviewingPostId(null);
      setReviewNote("");
      setReviewSharingEnabled(true);
    }
    catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to review blog post",
      );
    }
  }

  async function handleTogglePostSharing(
    postId: Id<"posts">,
    sharingEnabled: boolean,
  ) {
    try {
      await togglePostSharing({ postId, sharingEnabled });
      await revalidateBlogCacheAction();
      toast.success(
        sharingEnabled
          ? "Sharing permission granted for this blog"
          : "Sharing permission disabled for this blog",
      );
    }
    catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update sharing permission",
      );
    }
  }

  async function handleTogglePublish(postId: Id<"posts">, published: boolean) {
    try {
      await togglePublishPost({ postId, published });
      await revalidateBlogCacheAction();
      toast.success(published ? "Post published" : "Post unpublished");
    }
    catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update post",
      );
    }
  }

  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(
    null,
  );

  async function handleDeleteUser(user: {
    _id: Id<"userProfiles">;
    name: string;
    email: string;
  }) {
    try {
      const result = await deleteUser({ profileId: user._id });
      await revalidateBlogCacheAction();
      setConfirmDeleteUserId(null);
      const plural = result.deletedPostsCount === 1
        ? ""
        : "s";
      toast.success(
        `Deleted ${user.email} (${result.deletedPostsCount} post${plural} removed).`,
      );
    }
    catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to delete user",
      );
    }
  }

  async function handleDeletePost(postId: Id<"posts">) {
    try {
      await deletePost({ postId });
      await revalidateBlogCacheAction();
      toast.success("Post deleted");
    }
    catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to delete post",
      );
    }
  }

  if (profile === undefined) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!profile || !isAdmin) {
    return (
      <div className="py-12">
        <Card className="mx-auto max-w-xl border-destructive/40">
          <CardHeader>
            <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="size-6" />
            </div>
            <CardTitle>Administrator Access Required</CardTitle>
            <CardDescription>
              You do not have permission to view or manage the Admin Dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              Back to Home
            </Link>
            <Link href="/account" className={buttonVariants()}>
              My Account
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-4xl font-extrabold tracking-tight">
            <Shield className="size-8 text-primary" />
            Admin Dashboard
          </h1>
          <p className="mt-1 text-muted-foreground">
            Accept or decline account requests, review submitted blogs, grant
            blog sharing permission, and configure AVIF image limits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/create" className={buttonVariants({ size: "sm" })}>
            <PenTool className="size-4" />
            New Blog Post
          </Link>
          <Link
            href="/blog"
            prefetch={false}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ExternalLink className="size-4" />
            View Blog
          </Link>
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total Users" value={String(stats?.totalUsers ?? 0)} />
        <StatCard
          label="Active Users"
          value={String(stats?.activeUsers ?? 0)}
        />
        <StatCard
          label="Pending Requests"
          value={String(pendingRequestCount)}
        />
        <StatCard
          label="Pending Blog Reviews"
          value={String(pendingBlogPosts.length)}
        />
        <StatCard
          label="Published Posts"
          value={`${stats?.publishedPosts ?? 0} / ${stats?.totalPosts ?? 0}`}
        />
      </div>

      {/* 1. Account Requests (No Temporary Password — Accept / Reject only) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="size-5 text-primary" />
            Account Requests
            {pendingRequestCount > 0 && (
              <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
                {pendingRequestCount}
                {" "}
                pending
              </span>
            )}
          </CardTitle>
          <CardDescription>
            Accept or decline user requests. Once accepted, the user sees the
            status and sets up their own password and profile automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!accountRequests || accountRequests.length === 0
            ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No account requests yet.
                </p>
              )
            : (
                accountRequests.map(req => (
                  <div key={req._id} className="space-y-3 rounded-lg border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{req.name}</p>
                          <span
                            className={
                              req.status === "pending"
                                ? "rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 capitalize dark:text-amber-400"
                                : req.status === "approved"
                                  ? "rounded-full bg-green-500/15 px-2.5 py-0.5 text-xs font-medium text-green-700 capitalize dark:text-green-400"
                                  : "rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-medium text-destructive capitalize"
                            }
                          >
                            {req.status === "approved"
                              ? req.accountCreated
                                ? "Accepted & Set Up"
                                : "Accepted (Awaiting Setup)"
                              : req.status === "rejected"
                                ? "Declined"
                                : "Pending"}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {req.email}
                        </p>
                        {req.reason && (
                          <p className="pt-1 text-sm text-foreground/80">
                            &ldquo;
                            {req.reason}
                            &rdquo;
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Requested on
                          {" "}
                          {new Date(req.createdAt).toLocaleDateString("en-US")}
                        </p>
                      </div>

                      {req.status === "pending" && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              void handleDecisionRequest(req._id, "approved")}
                          >
                            <CheckCircle2 className="size-4" />
                            Accept
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              void handleDecisionRequest(req._id, "rejected")}
                          >
                            <XCircle className="size-4" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>

                    {req.status === "pending" && (
                      <Input
                        placeholder="Optional note shown to user..."
                        value={requestNotes[req._id] ?? ""}
                        onChange={e =>
                          setRequestNotes(prev => ({
                            ...prev,
                            [req._id]: e.target.value,
                          }))}
                        className="max-w-lg text-sm"
                      />
                    )}
                  </div>
                ))
              )}
        </CardContent>
      </Card>

      {/* 1b. Login Requests (Admin approves created user logins before unlocking profile/blogs) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="size-5 text-primary" />
            Login Requests
            {pendingLoginRequestCount > 0 && (
              <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
                {pendingLoginRequestCount}
                {" "}
                pending
              </span>
            )}
          </CardTitle>
          <CardDescription>
            Approve or decline login requests from newly created users. Once
            approved, they can access their profile, blogs, and password
            settings.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!loginRequests || loginRequests.length === 0
            ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No login requests yet.
                </p>
              )
            : (
                loginRequests.map(req => (
                  <div key={req._id} className="space-y-3 rounded-lg border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{req.name}</p>
                          <span
                            className={
                              req.status === "pending"
                                ? "rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 capitalize dark:text-amber-400"
                                : req.status === "approved"
                                  ? "rounded-full bg-green-500/15 px-2.5 py-0.5 text-xs font-medium text-green-700 capitalize dark:text-green-400"
                                  : "rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-medium text-destructive capitalize"
                            }
                          >
                            {req.status === "approved"
                              ? "Approved"
                              : req.status === "rejected"
                                ? "Rejected"
                                : "Pending"}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {req.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Requested login on
                          {" "}
                          {new Date(req.createdAt).toLocaleString("en-US")}
                        </p>
                      </div>

                      {req.status === "pending" && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              void handleReviewLoginRequest(req._id, "approved")}
                          >
                            <CheckCircle2 className="size-4" />
                            Approve Login
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              void handleReviewLoginRequest(req._id, "rejected")}
                          >
                            <XCircle className="size-4" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>

                    {req.status === "pending" && (
                      <Input
                        placeholder="Optional note shown to user..."
                        value={loginRequestNotes[req._id] ?? ""}
                        onChange={e =>
                          setLoginRequestNotes(prev => ({
                            ...prev,
                            [req._id]: e.target.value,
                          }))}
                        className="max-w-lg text-sm"
                      />
                    )}
                  </div>
                ))
              )}
        </CardContent>
      </Card>

      {/* 2. Blog Review Queue (Grant Publishing & Sharing Permission Here) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-5 text-primary" />
            Blog Review Queue
            {pendingBlogPosts.length > 0 && (
              <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
                {pendingBlogPosts.length}
                {" "}
                pending
              </span>
            )}
          </CardTitle>
          <CardDescription>
            Review user-submitted blogs, upload approved ones to the platform,
            and decide whether to grant sharing permission for each blog.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {pendingBlogPosts.length === 0
            ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No blogs waiting for review.
                </p>
              )
            : (
                pendingBlogPosts.map((post) => {
                  const isOpen = reviewingPostId === post._id;
                  return (
                    <div
                      key={post._id}
                      className="space-y-3 rounded-lg border p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-lg font-semibold">{post.title}</p>
                            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                              Pending Review
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            By
                            {" "}
                            {post.authorName ?? post.authorEmail ?? post.authorId}
                            {" · "}
                            {post.imageFormat?.toUpperCase() ?? "AVIF"}
                            {post.imageWidth && post.imageHeight
                              ? ` · ${post.imageWidth}×${post.imageHeight}`
                              : ""}
                            {post.imageSizeBytes
                              ? ` · ${formatBytes(post.imageSizeBytes)}`
                              : ""}
                          </p>
                          <p className="line-clamp-3 pt-1 text-sm text-foreground/85">
                            {post.body}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/blog/${post._id}`}
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            <ExternalLink className="size-3.5" />
                            Preview
                          </Link>
                          <Button
                            size="sm"
                            onClick={() => {
                              setReviewingPostId(isOpen ? null : post._id);
                              setReviewNote("");
                              setReviewSharingEnabled(true);
                            }}
                          >
                            <ClipboardCheck className="size-3.5" />
                            Review &amp; Set Permissions
                          </Button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="space-y-3 border-t pt-3">
                          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                            <input
                              type="checkbox"
                              checked={reviewSharingEnabled}
                              onChange={e =>
                                setReviewSharingEnabled(e.target.checked)}
                              className="size-4 accent-primary"
                            />
                            <span>
                              Grant sharing permission for this blog post
                            </span>
                          </label>

                          <Field>
                            <FieldLabel>
                              Review Note (optional — shown to author)
                            </FieldLabel>
                            <Input
                              value={reviewNote}
                              onChange={e => setReviewNote(e.target.value)}
                              placeholder="Looks great! / Please update the cover image..."
                            />
                          </Field>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              onClick={() =>
                                void handleReviewPost(post._id, "approved")}
                            >
                              <CheckCircle2 className="size-4" />
                              Approve &amp; Publish to Platform
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() =>
                                void handleReviewPost(post._id, "rejected")}
                            >
                              <XCircle className="size-4" />
                              Reject
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void handleDeletePost(post._id)}
                            >
                              <Trash2 className="size-4" />
                              Delete Blog
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setReviewingPostId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
        </CardContent>
      </Card>

      {/* 3. Create User Account */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="size-5 text-primary" />
            Create User Account
          </CardTitle>
          <CardDescription>
            Directly create a new User account with a username, email, and
            password without logging out of your Admin session.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <Field>
                <FieldLabel>Username</FieldLabel>
                <Input
                  value={newUsername}
                  onChange={e => setNewUsername(e.target.value)}
                  placeholder="johndoe"
                  required
                  minLength={2}
                  maxLength={50}
                />
              </Field>
              <Field>
                <FieldLabel>Email</FieldLabel>
                <Input
                  type="email"
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                  placeholder="john@example.com"
                  required
                />
              </Field>
              <Field>
                <FieldLabel>Password</FieldLabel>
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
            </div>

            <Button type="submit" disabled={isCreatingUser}>
              {isCreatingUser
                ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Creating user...
                    </>
                  )
                : (
                    <>
                      <UserPlus className="size-4" />
                      Create User
                    </>
                  )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 4. Manage Users & Per-User AVIF Image Limits (No Upload/Share columns here!) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-5 text-primary" />
            Manage Users &amp; AVIF Image Limits
          </CardTitle>
          <CardDescription>
            Manage user roles, account status, and per-user AVIF image size
            limits. Blog sharing permission is granted when reviewing each blog
            above.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-170 text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground uppercase">
              <tr>
                <th className="py-3 pr-4">User</th>
                <th className="p-3">Role</th>
                <th className="p-3">Max AVIF Image</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users?.map((user) => {
                const isExpanded = configuringUserId === user._id;
                const isSelf = user.userId === profile.userId;
                const isUserAdmin = user.role === "admin";
                return (
                  <Fragment key={user._id}>
                    <tr>
                      <td className="py-3 pr-4">
                        <p className="font-medium">
                          {user.name}
                          {isSelf && (
                            <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {user.email}
                        </p>
                      </td>
                      <td className="p-3">
                        <span
                          className={
                            isUserAdmin
                              ? "inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary"
                              : "inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground"
                          }
                        >
                          {isUserAdmin && <Shield className="size-3" />}
                          {isUserAdmin ? "Admin" : "User"}
                        </span>
                      </td>
                      <td className="p-3 text-xs text-muted-foreground">
                        {formatBytes(user.imageSettings.maxImageUploadSizeBytes)}
                        <br />
                        <span className="capitalize">
                          {user.imageSettings.imagePreset}
                          {" "}
                          · AVIF Q
                          {user.imageSettings.avifQuality}
                        </span>
                      </td>
                      <td className="p-3">
                        <Button
                          variant={user.isActive ? "outline" : "destructive"}
                          size="sm"
                          disabled={isSelf || isUserAdmin}
                          title={
                            isSelf || isUserAdmin
                              ? "You cannot deactivate the administrator account"
                              : undefined
                          }
                          onClick={() =>
                            void handleUserQuickUpdate({
                              profileId: user._id,
                              role: user.role,
                              isActive: !user.isActive,
                            })}
                        >
                          {user.isActive ? "Active" : "Disabled"}
                        </Button>
                      </td>
                      <td className="flex justify-end gap-2 p-3">
                        <Button
                          variant={isExpanded ? "default" : "outline"}
                          size="sm"
                          onClick={() =>
                            setConfiguringUserId(isExpanded ? null : user._id)}
                        >
                          <Settings className="size-3.5" />
                          {isExpanded ? "Hide" : "Configure"}
                        </Button>
                        {!isSelf && !isUserAdmin && (
                          confirmDeleteUserId === user._id
                            ? (
                                <>
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => void handleDeleteUser(user)}
                                  >
                                    Confirm
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              )
                            : (
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() =>
                                    setConfirmDeleteUserId(user._id)}
                                >
                                  <Trash2 className="size-3.5" />
                                  Delete
                                </Button>
                              )
                        )}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr>
                        <td colSpan={5} className="p-3">
                          <UserSettingsEditor
                            user={user as AdminManagedUser}
                            onClose={() => setConfiguringUserId(null)}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* 4. Manage Blog Posts */}
      <Card>
        <CardHeader>
          <CardTitle>Manage Blog Posts</CardTitle>
          <CardDescription>
            Publish/unpublish articles, toggle per-blog sharing permission,
            inspect AVIF metadata, or delete posts.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-180 text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground uppercase">
              <tr>
                <th className="py-3 pr-4">Title</th>
                <th className="p-3">Author</th>
                <th className="p-3">Image</th>
                <th className="p-3">Review Status</th>
                <th className="p-3">Sharing</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {posts?.map((post) => {
                const isPublished = post.published !== false;
                const status
                  = post.reviewStatus
                    ?? (isPublished ? "approved" : "pending_review");
                const isSharingEnabled = post.sharingEnabled === true;
                return (
                  <tr key={post._id}>
                    <td className="py-3 pr-4 font-medium">{post.title}</td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {post.authorName ?? post.authorEmail ?? post.authorId}
                    </td>
                    <td className="p-3 text-xs text-muted-foreground uppercase">
                      {post.imageFormat ?? "legacy"}
                      {post.imageSizeBytes
                        ? ` · ${formatBytes(post.imageSizeBytes)}`
                        : ""}
                    </td>
                    <td className="p-3">
                      <span
                        className={
                          status === "approved"
                            ? "rounded-full bg-green-500/15 px-2.5 py-0.5 text-xs font-medium text-green-700 dark:text-green-400"
                            : status === "rejected"
                              ? "rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-medium text-destructive"
                              : "rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400"
                        }
                      >
                        {status === "approved"
                          ? "Published"
                          : status === "rejected"
                            ? "Rejected"
                            : "Pending Review"}
                      </span>
                    </td>
                    <td className="p-3">
                      <Button
                        variant={isSharingEnabled ? "outline" : "secondary"}
                        size="sm"
                        disabled={!isPublished}
                        onClick={() =>
                          void handleTogglePostSharing(
                            post._id,
                            !isSharingEnabled,
                          )}
                      >
                        {isSharingEnabled
                          ? (
                              <>
                                <Share2 className="size-3.5 text-primary" />
                                Allowed
                              </>
                            )
                          : (
                              <>
                                <Lock className="size-3.5" />
                                Disabled
                              </>
                            )}
                      </Button>
                    </td>
                    <td className="flex justify-end gap-2 p-3">
                      <Link
                        href={`/blog/${post._id}`}
                        className={buttonVariants({
                          variant: "ghost",
                          size: "sm",
                        })}
                      >
                        <ExternalLink className="size-3.5" />
                        View
                      </Link>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void handleTogglePublish(post._id, !isPublished)}
                      >
                        {isPublished
                          ? (
                              <>
                                <EyeOff className="size-3.5" />
                                Unpublish
                              </>
                            )
                          : (
                              <>
                                <Eye className="size-3.5" />
                                Publish
                              </>
                            )}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleDeletePost(post._id)}
                      >
                        <Trash2 className="size-3.5" />
                        Delete
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-bold">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}
