"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { Shield, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";

import { ProfileSync } from "./profile-sync";
import { SearchInput } from "./search-input";
import { ThemeToggle } from "./theme-toggle";

export function Navbar() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const profile = useQuery(
    api.users.getCurrentProfile,
    isAuthenticated
      ? {}
      : "skip",
  );
  const router = useRouter();

  const isAdmin = Boolean(profile?.permissions?.isAdmin);
  const canUpload = Boolean(profile?.permissions?.canUploadBlogs);

  return (
    <nav className="flex w-full flex-wrap items-center justify-between gap-4 py-5">
      <ProfileSync />
      <div className="flex items-center gap-6 md:gap-8">
        <Link href="/">
          <h1 className="text-3xl font-bold">
            Next
            <span className="text-primary">Pro</span>
          </h1>
        </Link>

        <div className="flex flex-wrap items-center gap-1 md:gap-2">
          <Link className={buttonVariants({ variant: "ghost" })} href="/">
            Home
          </Link>
          <Link
            className={buttonVariants({ variant: "ghost" })}
            href="/blog"
            prefetch={false}
          >
            Blog
          </Link>
          {isAuthenticated && (
            <Link
              className={buttonVariants({ variant: "ghost" })}
              href="/my-blogs"
              prefetch={false}
            >
              My Blogs
            </Link>
          )}
          {isAuthenticated && canUpload && (
            <Link
              className={buttonVariants({ variant: "ghost" })}
              href="/create"
              prefetch={false}
            >
              Create
            </Link>
          )}
          {isAuthenticated && (
            <Link
              className={buttonVariants({ variant: "ghost" })}
              href="/account"
              prefetch={false}
            >
              <User className="size-4" />
              Account
            </Link>
          )}
          {isAdmin && (
            <Link
              className={buttonVariants({ variant: "ghost" })}
              href="/admin"
              prefetch={false}
            >
              <Shield className="size-4 text-primary" />
              Admin
            </Link>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="mr-2 hidden lg:block">
          <SearchInput />
        </div>
        {isLoading
          ? null
          : isAuthenticated
            ? (
                <Button
                  onClick={() =>
                    authClient.signOut({
                      fetchOptions: {
                        onSuccess: () => {
                          toast.success("Logged out successfully");
                          router.push("/");
                          router.refresh();
                        },
                        onError: (error) => {
                          toast.error(error.error.message);
                        },
                      },
                    })}
                >
                  Logout
                </Button>
              )
            : (
                <>
                  <Link
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                    href="/user/request"
                  >
                    Request Access
                  </Link>
                  <Link
                    className={buttonVariants({ size: "sm" })}
                    href="/user/login"
                  >
                    User Login
                  </Link>
                </>
              )}
        <ThemeToggle />
      </div>
    </nav>
  );
}
