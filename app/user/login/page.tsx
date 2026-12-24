"use client";

import type z from "zod";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, User, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { loginSchema } from "@/app/schemas/auth";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/lib/auth-client";

export default function UserLoginPage() {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function onSubmit(data: z.infer<typeof loginSchema>) {
    startTransition(async () => {
      try {
        await authClient.signIn.email({
          email: data.email,
          password: data.password,
          fetchOptions: {
            onSuccess: () => {
              toast.success("Logged in successfully");
              router.push("/account");
              router.refresh();
            },
            onError: (error) => {
              toast.error(error.error.message);
            },
          },
        });
      }
      catch {
        toast.error(
          "Unable to reach the authentication service. Check that Convex is running and try again.",
        );
      }
    });
  }

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft className="size-4" />
          Back to Home
        </Link>

        <Card className="shadow-lg">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-secondary text-foreground">
              <User className="size-7" />
            </div>
            <CardTitle className="text-2xl font-bold">User Login</CardTitle>
            <CardDescription>
              Sign in with the account approved by your administrator.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <form onSubmit={form.handleSubmit(onSubmit)}>
              <FieldGroup className="gap-y-4">
                <Controller
                  name="email"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field>
                      <FieldLabel>Email</FieldLabel>
                      <Input
                        aria-invalid={fieldState.invalid}
                        placeholder="user@example.com"
                        type="email"
                        {...field}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="password"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field>
                      <FieldLabel>Password</FieldLabel>
                      <Input
                        aria-invalid={fieldState.invalid}
                        placeholder="••••••••"
                        type="password"
                        {...field}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Button className="w-full" disabled={isPending}>
                  {isPending
                    ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Signing in...</span>
                        </>
                      )
                    : (
                        <span>Sign in</span>
                      )}
                </Button>
              </FieldGroup>
            </form>

            <div className="space-y-3">
              <Separator />
              <div className="rounded-lg border border-dashed bg-muted/40 p-4 text-center">
                <p className="text-sm font-medium">Don&apos;t have an account yet?</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Submit a request and the administrator will review and grant
                  you access.
                </p>
                <Link
                  href="/user/request"
                  className={buttonVariants({
                    variant: "outline",
                    className: "mt-3 w-full",
                  })}
                >
                  <UserPlus className="size-4" />
                  Request an Account
                </Link>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-2 border-t pt-4 text-center text-sm text-muted-foreground">
            <p>
              Are you an administrator?
              {" "}
              <Link
                href="/admin/login"
                className="font-medium text-primary hover:underline"
              >
                Admin Login
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
