"use client";

import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  UserPlus,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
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

const LAST_REQUEST_EMAIL_KEY = "nextpro_last_request_email";

export default function RequestAccountPage() {
  const router = useRouter();
  const submitRequest = useMutation(api.accountRequests.submitAccountRequest);
  const [isPending, startTransition] = useTransition();
  const [submitted, setSubmitted] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");

  // Request status lookup state
  const [lookupInput, setLookupInput] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");
  const requestStatus = useQuery(
    api.accountRequests.getRequestStatusByEmail,
    lookupEmail
      ? { email: lookupEmail }
      : "skip",
  );

  // Restore last submitted email so user can watch status live across refreshes
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_REQUEST_EMAIL_KEY);
      if (saved) {
        setLookupInput(saved);
        setLookupEmail(saved);
      }
    }
    catch {
      // ignore storage errors
    }
  }, []);

  // Automatically open the User Account Setup page once Admin accepts the request
  useEffect(() => {
    if (
      requestStatus?.found
      && requestStatus.status === "approved"
      && !requestStatus.accountCreated
    ) {
      const timer = setTimeout(() => {
        router.push(
          `/user/setup?email=${encodeURIComponent(requestStatus.email)}`,
        );
      }, 1500);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [requestStatus, router]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      try {
        await submitRequest({
          name,
          email,
          reason,
        });
        const normalized = email.trim().toLowerCase();
        try {
          window.localStorage.setItem(LAST_REQUEST_EMAIL_KEY, normalized);
        }
        catch {
          // ignore storage errors
        }
        setSubmitted(true);
        setLookupInput(normalized);
        setLookupEmail(normalized);
        toast.success("Account request sent to the administrator!");
      }
      catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to submit account request.",
        );
      }
    });
  }

  function handleCheckStatus(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = lookupInput.trim().toLowerCase();
    setLookupEmail(normalized);
    try {
      window.localStorage.setItem(LAST_REQUEST_EMAIL_KEY, normalized);
    }
    catch {
      // ignore storage errors
    }
  }

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/user/login"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft className="size-4" />
          Back to User Login
        </Link>

        {submitted
          ? (
              <Card className="border-green-500/40 shadow-lg">
                <CardHeader className="text-center">
                  <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-green-500/15 text-green-600 dark:text-green-400">
                    <CheckCircle2 className="size-8" />
                  </div>
                  <CardTitle className="text-2xl font-bold">
                    Request Sent to Admin
                  </CardTitle>
                  <CardDescription>
                    Your request for
                    {" "}
                    <strong>{email}</strong>
                    {" "}
                    is waiting for administrator approval.
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-center text-sm text-muted-foreground">
                  Stay on this page (or return anytime) to see your live
                  status. The moment the admin accepts your request, your
                  profile setup page will open automatically.
                </CardContent>
                <CardFooter className="flex flex-col gap-2">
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
            )
          : (
              <Card className="shadow-lg">
                <CardHeader className="text-center">
                  <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <UserPlus className="size-7" />
                  </div>
                  <CardTitle className="text-2xl font-bold">
                    Request Account Access
                  </CardTitle>
                  <CardDescription>
                    Submit your request. Once the admin accepts it, you will set
                    up your own password and profile.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit}>
                    <FieldGroup className="gap-y-4">
                      <Field>
                        <FieldLabel>Full Name</FieldLabel>
                        <Input
                          value={name}
                          onChange={e => setName(e.target.value)}
                          placeholder="Jane Doe"
                          required
                          minLength={2}
                          maxLength={50}
                        />
                      </Field>

                      <Field>
                        <FieldLabel>Email Address</FieldLabel>
                        <Input
                          type="email"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          placeholder="jane@example.com"
                          required
                        />
                      </Field>

                      <Field>
                        <FieldLabel>Reason for Access (optional)</FieldLabel>
                        <Textarea
                          value={reason}
                          onChange={e => setReason(e.target.value)}
                          placeholder="Briefly tell the admin why you need an account..."
                          rows={3}
                          maxLength={500}
                        />
                      </Field>

                      <Button className="w-full" disabled={isPending}>
                        {isPending
                          ? (
                              <>
                                <Loader2 className="size-4 animate-spin" />
                                <span>Submitting request...</span>
                              </>
                            )
                          : (
                              <span>Send Request to Admin</span>
                            )}
                      </Button>
                    </FieldGroup>
                  </form>
                </CardContent>
              </Card>
            )}

        {/* Live Account Request Status Checker */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Search className="size-4 text-primary" />
              Account Request Status
            </CardTitle>
            <CardDescription>
              Live status of your request (pending, accepted, or declined).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCheckStatus} className="flex gap-2">
              <Input
                type="email"
                placeholder="you@example.com"
                value={lookupInput}
                onChange={e => setLookupInput(e.target.value)}
                required
              />
              <Button type="submit" variant="outline">
                Check
              </Button>
            </form>

            {lookupEmail && requestStatus === undefined && (
              <div className="flex items-center justify-center py-3 text-sm text-muted-foreground">
                <Loader2 className="mr-2 size-4 animate-spin" />
                Checking status...
              </div>
            )}

            {requestStatus && !requestStatus.found && (
              <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
                No request found for
                {" "}
                <strong>{lookupEmail}</strong>
                .
              </p>
            )}

            {requestStatus && requestStatus.found && (
              <div
                className={
                  requestStatus.status === "approved"
                    ? "space-y-2 rounded-lg border border-green-500/40 bg-green-500/10 p-4"
                    : requestStatus.status === "rejected"
                      ? "space-y-2 rounded-lg border border-destructive/40 bg-destructive/10 p-4"
                      : "space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4"
                }
              >
                <div className="flex items-center gap-2 font-semibold">
                  {requestStatus.status === "approved"
                    ? (
                        <CheckCircle2 className="size-5 text-green-600 dark:text-green-400" />
                      )
                    : requestStatus.status === "rejected"
                      ? <XCircle className="size-5 text-destructive" />
                      : (
                          <Clock className="size-5 text-amber-600 dark:text-amber-400" />
                        )}
                  <span>
                    Status:
                    {" "}
                    {requestStatus.status === "approved"
                      ? requestStatus.accountCreated
                        ? "Accepted & Active"
                        : "Accepted! Opening Profile Setup..."
                      : requestStatus.status === "rejected"
                        ? "Declined"
                        : "Pending Admin Review"}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {requestStatus.status === "approved"
                    ? requestStatus.accountCreated
                      ? "Your account is already set up. Sign in to write blogs."
                      : "The admin accepted your request! Redirecting you to set up your password and profile..."
                    : requestStatus.status === "rejected"
                      ? "Your account request was declined by the administrator."
                      : "Waiting for the admin to accept or decline your request."}
                </p>
                {requestStatus.adminNote && (
                  <p className="text-xs text-foreground/80 italic">
                    Admin note:
                    {" "}
                    {requestStatus.adminNote}
                  </p>
                )}
                {requestStatus.status === "approved"
                  && !requestStatus.accountCreated && (
                  <Link
                    href={`/user/setup?email=${encodeURIComponent(requestStatus.email)}`}
                    className={buttonVariants({ size: "sm", className: "mt-2" })}
                  >
                    Set Up Your Account &amp; Profile
                  </Link>
                )}
                {requestStatus.status === "approved"
                  && requestStatus.accountCreated && (
                  <Link
                    href="/user/login"
                    className={buttonVariants({ size: "sm", className: "mt-2" })}
                  >
                    Go to User Login
                  </Link>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
