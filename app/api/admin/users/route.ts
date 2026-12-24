import { fetchMutation, fetchQuery } from "convex/nextjs";
import { NextResponse } from "next/server";
import z from "zod";

import { api } from "@/convex/_generated/api";
import { getToken } from "@/lib/auth-server";
import { IMAGE_SIZE_PRESETS } from "@/lib/image-config";

const createUserPayloadSchema = z.object({
  name: z.string().trim().min(2).max(50),
  email: z.email(),
  password: z.string().min(8).max(64),
  maxImageUploadSizeMb: z.number().min(0.1).max(50).optional(),
  imagePreset: z.enum(["compact", "balanced", "high"]).optional(),
});

export async function POST(request: Request) {
  try {
    const token = await getToken(request);
    if (!token) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }

    const currentProfile = await fetchQuery(
      api.users.getCurrentProfile,
      {},
      { token },
    );

    if (!currentProfile || !currentProfile.permissions.isAdmin) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 },
      );
    }

    const json = await request.json();
    const parsed = createUserPayloadSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid user data.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const siteUrl
      = process.env.SITE_URL?.replace(/\/+$/, "")
        ?? new URL(request.url).origin;

    const signUpResponse = await fetch(`${siteUrl}/api/auth/sign-up/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      }),
    });

    const signUpBody = (await signUpResponse.json().catch(() => ({}))) as {
      user?: { id?: string; email?: string; name?: string };
      message?: string;
      error?: string;
    };

    if (!signUpResponse.ok || !signUpBody.user?.id) {
      return NextResponse.json(
        {
          error:
            signUpBody.message
            ?? signUpBody.error
            ?? "Failed to create authentication account.",
        },
        {
          status: Math.max(signUpResponse.status, 400),
        },
      );
    }

    const preset = parsed.data.imagePreset
      ? IMAGE_SIZE_PRESETS[parsed.data.imagePreset]
      : undefined;

    const profile = await fetchMutation(
      api.users.adminProvisionUserProfile,
      {
        userId: signUpBody.user.id,
        email: parsed.data.email,
        name: parsed.data.name,
        // Single-admin rule: Admin always creates regular user accounts
        role: "user",
        canUploadBlogs: true,
        canShareBlogs: true,
        maxImageUploadSizeBytes:
          parsed.data.maxImageUploadSizeMb !== undefined
            ? Math.round(parsed.data.maxImageUploadSizeMb * 1024 * 1024)
            : undefined,
        imagePreset: preset?.id,
        maxImageWidth: preset?.maxWidth,
        maxImageHeight: preset?.maxHeight,
        avifQuality: preset?.avifQuality,
        requireLoginApproval: true,
        isActive: true,
      },
      { token },
    );

    return NextResponse.json({ user: profile }, { status: 201 });
  }
  catch (error) {
    const message
      = error instanceof Error
        ? error.message
        : "Failed to create user.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
