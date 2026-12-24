"use client";

import type z from "zod";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "convex/react";
import { Loader2, Shield, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { signUpSchema } from "@/app/schemas/auth";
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
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";

export default function SignUpPage() {
  const [isPending, startTransition] = useTransition();
  const hasAdmin = useQuery(api.users.hasAnyAdmin);
  const router = useRouter();
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      email: "",
      name: "",
      password: "",
    },
  });

  if (hasAdmin === undefined) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (hasAdmin) {
    return (
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <UserPlus className="size-6" />
          </div>
          <CardTitle>Account Approval Required</CardTitle>
          <CardDescription>
            Direct public registration is closed. Submit a request and an
            administrator will approve your account and assign permissions.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col gap-2">
          <Link
            href="/user/request"
            className={buttonVariants({ className: "w-full" })}
          >
            Request Account Access
          </Link>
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
    );
  }

  async function onSubmit(data: z.infer<typeof signUpSchema>) {
    startTransition(async () => {
      try {
        await authClient.signUp.email({
          email: data.email,
          name: data.name,
          password: data.password,
          fetchOptions: {
            onSuccess: () => {
              toast.success("Admin account created successfully");
              router.push("/admin");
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
    <Card>
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Shield className="size-6" />
        </div>
        <CardTitle>Initial Admin Setup</CardTitle>
        <CardDescription>
          No administrator exists yet. Create the first account to become the
          platform administrator.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup className="gap-y-4">
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel>Full Name</FieldLabel>
                  <Input
                    aria-invalid={fieldState.invalid}
                    placeholder="Admin Name"
                    {...field}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <Controller
              name="email"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel>Admin Email</FieldLabel>
                  <Input
                    aria-invalid={fieldState.invalid}
                    placeholder="admin@example.com"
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
                    placeholder="Min 8 characters"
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
                      <span>Creating admin...</span>
                    </>
                  )
                : (
                    <span>Create Admin Account</span>
                  )}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
