import { fetchMutation, fetchQuery } from "convex/nextjs";
import { NextResponse } from "next/server";
import z from "zod";

import { api } from "@/convex/_generated/api";

const completeSetupSchema = z.object({
  email: z.email(),
  name: z.string().trim().min(2).max(50),
  password: z.string().min(8).max(64),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = completeSetupSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please provide a valid name, email, and password (min 8 characters).",
        },
        { status: 400 },
      );
    }

    const email = parsed.data.email.trim().toLowerCase();

    // Authoritative check: only allow account creation if Admin approved this email
    const requestStatus = await fetchQuery(
      api.accountRequests.getRequestStatusByEmail,
      { email },
    );

    if (!requestStatus || !requestStatus.found) {
      return NextResponse.json(
        { error: "No account request found for this email." },
        { status: 403 },
      );
    }

    if (requestStatus.status !== "approved") {
      return NextResponse.json(
        { error: "Your account request has not been approved by the admin yet." },
        { status: 403 },
      );
    }

    if (requestStatus.accountCreated) {
      return NextResponse.json(
        { error: "This account has already been set up. Please sign in on the User Login page." },
        { status: 409 },
      );
    }

    const siteUrl
      = process.env.SITE_URL?.replace(/\/+$/, "")
        ?? new URL(request.url).origin;

    const signUpResponse = await fetch(`${siteUrl}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: parsed.data.name,
        email,
        password: parsed.data.password,
      }),
    });

    const signUpBody = (await signUpResponse.json().catch(() => ({}))) as {
      user?: { id?: string };
      message?: string;
      error?: string;
    };

    if (!signUpResponse.ok || !signUpBody.user?.id) {
      return NextResponse.json(
        {
          error:
            signUpBody.message
            ?? signUpBody.error
            ?? "Failed to create account.",
        },
        {
          status: Math.max(signUpResponse.status, 400),
        },
      );
    }

    await fetchMutation(api.accountRequests.markRequestAccountCreated, {
      email,
    });

    return NextResponse.json({ success: true });
  }
  catch (error) {
    const message
      = error instanceof Error
        ? error.message
        : "Failed to complete account setup.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
