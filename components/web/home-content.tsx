"use client";

import { useConvexAuth, useQuery } from "convex/react";
import {
  BookOpen,
  Lock,
  PenTool,
  Shield,
  User,
  UserPlus,
} from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { api } from "@/convex/_generated/api";

export function HomeContent() {
  const { isAuthenticated } = useConvexAuth();
  const profile = useQuery(
    api.users.getCurrentProfile,
    isAuthenticated
      ? {}
      : "skip",
  );
  const publicSettings = useQuery(api.settings.getPublicSettings);

  const isAdmin = Boolean(profile?.permissions?.isAdmin);
  const canUpload = Boolean(profile?.permissions?.canUploadBlogs);
  const canShare
    = profile !== undefined && profile !== null
      ? profile.permissions.canShareBlogs
      : (publicSettings?.allowUserBlogSharing ?? true);

  return (
    <div className="flex flex-col">
      {/* Role-aware Hero Section */}
      <section className="flex flex-1 flex-col items-center justify-center px-4 py-14 text-center">
        <div className="mx-auto max-w-3xl animate-in space-y-6 duration-500 fade-in slide-in-from-bottom-4">
          {isAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3.5 py-1 text-xs font-semibold text-primary">
              <Shield className="size-3.5" />
              Administrator
            </span>
          )}
          {isAuthenticated && !isAdmin && profile && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3.5 py-1 text-xs font-semibold text-foreground">
              <User className="size-3.5" />
              User Account
            </span>
          )}

          <h1 className="bg-linear-to-r from-primary to-primary/60 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent lg:text-6xl">
            {isAdmin
              ? "Admin Control Center"
              : isAuthenticated && profile
                ? `Welcome, ${profile.name}`
                : "Welcome to NextPro Blog"}
          </h1>

          <p className="text-lg leading-relaxed text-muted-foreground sm:text-xl">
            {isAdmin
              ? "Manage user accounts, approve access requests, control blog upload and sharing permissions, publish posts, and configure AVIF image limits."
              : isAuthenticated
                ? "Read the latest articles, manage your profile, and access features enabled for your account by the administrator."
                : "Read curated articles with fast AVIF image delivery. Request an account to get approved access from the administrator."}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            {isAdmin
              ? (
                  <>
                    <Button asChild size="lg" className="rounded-full px-8">
                      <Link href="/admin" prefetch={false}>
                        <Shield className="size-4" />
                        Open Admin Dashboard
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="rounded-full px-8"
                    >
                      <Link href="/create" prefetch={false}>
                        <PenTool className="size-4" />
                        Publish a Post
                      </Link>
                    </Button>
                  </>
                )
              : (
                  <>
                    <Button asChild size="lg" className="rounded-full px-8">
                      <Link href="/blog" prefetch={false}>
                        Start Reading
                      </Link>
                    </Button>
                    {isAuthenticated
                      ? canUpload
                        ? (
                            <Button
                              asChild
                              variant="outline"
                              size="lg"
                              className="rounded-full px-8"
                            >
                              <Link href="/create" prefetch={false}>
                                Write a Post
                              </Link>
                            </Button>
                          )
                        : (
                            <Button
                              asChild
                              variant="outline"
                              size="lg"
                              className="rounded-full px-8"
                            >
                              <Link href="/account" prefetch={false}>
                                My Account
                              </Link>
                            </Button>
                          )
                      : (
                          <Button
                            asChild
                            variant="outline"
                            size="lg"
                            className="rounded-full px-8"
                          >
                            <Link href="/user/request">
                              Request Access
                            </Link>
                          </Button>
                        )}
                  </>
                )}
          </div>
        </div>
      </section>

      {/* Role-aware Cards Section */}
      <section className="px-4 py-6">
        <div className="mx-auto grid w-full max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {isAdmin
            ? (
                <>
                  <Card className="flex flex-col border-primary/30 shadow-md transition-shadow duration-300 hover:shadow-lg">
                    <CardHeader>
                      <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Shield className="size-6" />
                      </div>
                      <CardTitle>Admin Dashboard</CardTitle>
                      <CardDescription>
                        Users, requests &amp; platform permissions
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <p className="text-sm text-muted-foreground">
                        Approve user requests, create accounts, toggle blog
                        upload/sharing permissions, and set maximum image upload
                        limits.
                      </p>
                    </CardContent>
                    <CardFooter>
                      <Link
                        href="/admin"
                        prefetch={false}
                        className={buttonVariants({ className: "w-full" })}
                      >
                        Manage Platform
                      </Link>
                    </CardFooter>
                  </Card>

                  <Card className="flex flex-col border-none shadow-md transition-shadow duration-300 hover:shadow-lg">
                    <CardHeader>
                      <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <PenTool className="size-6" />
                      </div>
                      <CardTitle>Publish &amp; Moderate</CardTitle>
                      <CardDescription>
                        Create and manage blog articles
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <p className="text-sm text-muted-foreground">
                        Publish new articles with automatic AVIF compression in
                        Convex storage, or review existing posts.
                      </p>
                    </CardContent>
                    <CardFooter className="flex gap-2">
                      <Link
                        href="/create"
                        prefetch={false}
                        className={buttonVariants({
                          variant: "outline",
                          className: "flex-1",
                        })}
                      >
                        New Post
                      </Link>
                      <Link
                        href="/blog"
                        prefetch={false}
                        className={buttonVariants({
                          variant: "outline",
                          className: "flex-1",
                        })}
                      >
                        View Blog
                      </Link>
                    </CardFooter>
                  </Card>

                  <Card className="flex flex-col border-none shadow-md transition-shadow duration-300 hover:shadow-lg">
                    <CardHeader>
                      <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <User className="size-6" />
                      </div>
                      <CardTitle>My Account</CardTitle>
                      <CardDescription>Profile &amp; active status</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <p className="text-sm text-muted-foreground">
                        Update your display name, bio, and avatar URL from your
                        personal profile settings.
                      </p>
                    </CardContent>
                    <CardFooter>
                      <Link
                        href="/account"
                        prefetch={false}
                        className={buttonVariants({
                          variant: "outline",
                          className: "w-full",
                        })}
                      >
                        Account Settings
                      </Link>
                    </CardFooter>
                  </Card>
                </>
              )
            : isAuthenticated
              ? (
                  <>
                    <Card className="flex flex-col border-none shadow-md transition-shadow duration-300 hover:shadow-lg">
                      <CardHeader>
                        <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <BookOpen className="size-6" />
                        </div>
                        <CardTitle>Blog</CardTitle>
                        <CardDescription>
                          Sharing:
                          {" "}
                          {canShare ? "Allowed" : "Disabled by Admin"}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex-1">
                        <p className="text-sm text-muted-foreground">
                          Browse published articles with responsive AVIF image
                          delivery.
                        </p>
                      </CardContent>
                      <CardFooter>
                        <Link
                          href="/blog"
                          prefetch={false}
                          className={buttonVariants({
                            variant: "outline",
                            className: "w-full",
                          })}
                        >
                          Visit Blog
                        </Link>
                      </CardFooter>
                    </Card>

                    <Card className="flex flex-col border-none shadow-md transition-shadow duration-300 hover:shadow-lg">
                      <CardHeader>
                        <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          {canUpload
                            ? <PenTool className="size-6" />
                            : <Lock className="size-6 text-muted-foreground" />}
                        </div>
                        <CardTitle>Create Post</CardTitle>
                        <CardDescription>
                          Upload:
                          {" "}
                          {canUpload ? "Allowed" : "Restricted by Admin"}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex-1">
                        <p className="text-sm text-muted-foreground">
                          {canUpload
                            ? "You have permission to create and upload new blog posts."
                            : "Blog uploading is currently disabled for your account by the administrator."}
                        </p>
                      </CardContent>
                      <CardFooter>
                        {canUpload
                          ? (
                              <Link
                                href="/create"
                                prefetch={false}
                                className={buttonVariants({
                                  variant: "outline",
                                  className: "w-full",
                                })}
                              >
                                Create Post
                              </Link>
                            )
                          : (
                              <Button
                                variant="outline"
                                className="w-full"
                                disabled
                              >
                                <Lock className="size-4" />
                                Upload Disabled
                              </Button>
                            )}
                      </CardFooter>
                    </Card>

                    <Card className="flex flex-col border-none shadow-md transition-shadow duration-300 hover:shadow-lg">
                      <CardHeader>
                        <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <User className="size-6" />
                        </div>
                        <CardTitle>My Account</CardTitle>
                        <CardDescription>
                          Profile &amp; assigned permissions
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex-1">
                        <p className="text-sm text-muted-foreground">
                          Manage your account information and review permissions
                          assigned by the administrator.
                        </p>
                      </CardContent>
                      <CardFooter>
                        <Link
                          href="/account"
                          prefetch={false}
                          className={buttonVariants({
                            variant: "outline",
                            className: "w-full",
                          })}
                        >
                          Manage Profile
                        </Link>
                      </CardFooter>
                    </Card>
                  </>
                )
              : (
                  <>
                    <Card className="flex flex-col border-none shadow-md transition-shadow duration-300 hover:shadow-lg">
                      <CardHeader>
                        <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <BookOpen className="size-6" />
                        </div>
                        <CardTitle>Blog</CardTitle>
                        <CardDescription>Read our latest articles</CardDescription>
                      </CardHeader>
                      <CardContent className="flex-1">
                        <p className="text-sm text-muted-foreground">
                          Browse published posts with optimized, responsive AVIF
                          images.
                        </p>
                      </CardContent>
                      <CardFooter>
                        <Link
                          href="/blog"
                          prefetch={false}
                          className={buttonVariants({
                            variant: "outline",
                            className: "w-full",
                          })}
                        >
                          Visit Blog
                        </Link>
                      </CardFooter>
                    </Card>

                    <Card className="flex flex-col border-none shadow-md transition-shadow duration-300 hover:shadow-lg">
                      <CardHeader>
                        <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <UserPlus className="size-6" />
                        </div>
                        <CardTitle>Request Access</CardTitle>
                        <CardDescription>
                          New here? Request an account
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex-1">
                        <p className="text-sm text-muted-foreground">
                          Submit your details and the administrator will review
                          and grant you access.
                        </p>
                      </CardContent>
                      <CardFooter>
                        <Link
                          href="/user/request"
                          className={buttonVariants({
                            variant: "outline",
                            className: "w-full",
                          })}
                        >
                          Request Account
                        </Link>
                      </CardFooter>
                    </Card>

                    <Card className="flex flex-col border-none shadow-md transition-shadow duration-300 hover:shadow-lg">
                      <CardHeader>
                        <div className="mb-4 flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <User className="size-6" />
                        </div>
                        <CardTitle>User Login</CardTitle>
                        <CardDescription>
                          Already approved by Admin?
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex-1">
                        <p className="text-sm text-muted-foreground">
                          Sign in to your account to manage your profile and
                          access permitted features.
                        </p>
                      </CardContent>
                      <CardFooter>
                        <Link
                          href="/user/login"
                          className={buttonVariants({
                            variant: "outline",
                            className: "w-full",
                          })}
                        >
                          Go to User Login
                        </Link>
                      </CardFooter>
                    </Card>
                  </>
                )}
        </div>
      </section>
    </div>
  );
}
