"use client";

import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  UserCheck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";

export default function UserSetupPage() {
  return (
    <Suspense
      fallback={(
        <div className="flex min-h-[80vh] items-center justify-center">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      )}
    >
      <UserSetupContent />
    </Suspense>
  );
}

function UserSetupContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialEmail = searchParams.get("email")?.trim().toLowerCase() ?? "";

  const [emailInput, setEmailInput] = useState(initialEmail);
  const [checkedEmail, setCheckedEmail] = useState(initialEmail);
  const requestStatus = useQuery(
    api.accountRequests.getRequestStatusByEmail,
    checkedEmail
      ? { email: checkedEmail }
      : "skip",
  );

  const updateMyProfile = useMutation(api.users.updateMyProfile);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  const resolvedName
    = name || (requestStatus?.found ? requestStatus.name : "");

  function handleCheck(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckedEmail(emailInput.trim().toLowerCase());
  }

  function handleCompleteSetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkedEmail) {
      return;
    }

    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch("/api/user/complete-setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: checkedEmail,
            name: resolvedName,
            password,
          }),
        });

        const body = (await res.json()) as { error?: string };
        if (!res.ok || body.error) {
          toast.error(body.error ?? "Failed to complete account setup.");
          return;
        }

        const signInResult = await authClient.signIn.email({
          email: checkedEmail,
          password,
        });

        if (signInResult.error) {
          toast.success(
            "Account created! Please sign in on the User Login page.",
          );
          router.push("/user/login");
          return;
        }

        // Brief retry-safe profile save after Better Auth session is established
        try {
          await updateMyProfile({
            name: resolvedName,
            bio,
            avatarUrl,
          });
        }
        catch {
          // Profile will auto-sync via ProfileSync on /account
        }

        toast.success("Account & profile setup complete! You can now write a blog.");
        router.push("/account");
        router.refresh();
      }
      catch {
        toast.error("Network error while setting up your account.");
      }
    });
  }

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/user/request"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft className="size-4" />
          Back to Request Status
        </Link>

        {!checkedEmail && (
          <Card>
            <CardHeader>
              <CardTitle>Set Up Your Approved Account</CardTitle>
              <CardDescription>
                Enter the email address that was approved by the administrator.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCheck} className="flex gap-2">
                <Input
                  type="email"
                  value={emailInput}
                  onChange={e => setEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
                <Button type="submit">Continue</Button>
              </form>
            </CardContent>
          </Card>
        )}

        {checkedEmail && requestStatus === undefined && (
          <Card>
            <CardContent className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-5 animate-spin" />
              Checking your approval status...
            </CardContent>
          </Card>
        )}

        {checkedEmail && requestStatus && !requestStatus.found && (
          <Card className="border-destructive/40">
            <CardHeader>
              <CardTitle>No Request Found</CardTitle>
              <CardDescription>
                We couldn&apos;t find an account request for
                {" "}
                <strong>{checkedEmail}</strong>
                .
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Link
                href="/user/request"
                className={buttonVariants({ className: "w-full" })}
              >
                Submit an Account Request
              </Link>
            </CardFooter>
          </Card>
        )}

        {requestStatus?.found && requestStatus.status === "pending" && (
          <Card className="border-amber-500/40">
            <CardHeader className="text-center">
              <Clock className="mx-auto mb-2 size-10 text-amber-600 dark:text-amber-400" />
              <CardTitle>Waiting for Admin Approval</CardTitle>
              <CardDescription>
                Your request for
                {" "}
                <strong>{checkedEmail}</strong>
                {" "}
                is still pending. This page updates automatically when the admin
                accepts it.
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        {requestStatus?.found && requestStatus.status === "rejected" && (
          <Card className="border-destructive/40">
            <CardHeader className="text-center">
              <XCircle className="mx-auto mb-2 size-10 text-destructive" />
              <CardTitle>Request Declined</CardTitle>
              <CardDescription>
                The administrator declined your request for
                {" "}
                <strong>{checkedEmail}</strong>
                .
                {requestStatus.adminNote
                  ? ` Note: ${requestStatus.adminNote}`
                  : ""}
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Link
                href="/"
                className={buttonVariants({
                  variant: "outline",
                  className: "w-full",
                })}
              >
                Return Home
              </Link>
            </CardFooter>
          </Card>
        )}

        {requestStatus?.found
          && requestStatus.status === "approved"
          && requestStatus.accountCreated && (
          <Card className="border-green-500/40">
            <CardHeader className="text-center">
              <CheckCircle2 className="mx-auto mb-2 size-10 text-green-600 dark:text-green-400" />
              <CardTitle>Account Already Set Up</CardTitle>
              <CardDescription>
                Your account for
                {" "}
                <strong>{checkedEmail}</strong>
                {" "}
                is ready. Sign in on the User Login page.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Link
                href="/user/login"
                className={buttonVariants({ className: "w-full" })}
              >
                Go to User Login
              </Link>
            </CardFooter>
          </Card>
        )}

        {requestStatus?.found
          && requestStatus.status === "approved"
          && !requestStatus.accountCreated && (
          <Card className="border-green-500/40 shadow-lg">
            <CardHeader className="text-center">
              <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-green-500/15 text-green-600 dark:text-green-400">
                <UserCheck className="size-7" />
              </div>
              <CardTitle className="text-2xl font-bold">
                Access Approved — Set Up Your Profile
              </CardTitle>
              <CardDescription>
                Create your own password and complete your profile for
                {" "}
                <strong>{checkedEmail}</strong>
                .
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCompleteSetup}>
                <FieldGroup className="gap-y-4">
                  <Field>
                    <FieldLabel>Display Name</FieldLabel>
                    <Input
                      value={resolvedName}
                      onChange={e => setName(e.target.value)}
                      placeholder="Your name"
                      required
                      minLength={2}
                      maxLength={50}
                    />
                  </Field>

                  <Field>
                    <FieldLabel>Choose Your Password</FieldLabel>
                    <Input
                      type="password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      required
                      minLength={8}
                      maxLength={64}
                    />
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
                      placeholder="Tell readers about yourself..."
                      rows={3}
                      maxLength={300}
                    />
                  </Field>

                  <Button className="w-full" disabled={isPending}>
                    {isPending
                      ? (
                          <>
                            <Loader2 className="size-4 animate-spin" />
                            Setting up your account...
                          </>
                        )
                      : (
                          "Create Account & Set Up Profile"
                        )}
                  </Button>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
