import { fetchQuery } from "convex/nextjs";
import { NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";
import { getToken } from "@/lib/auth-server";

export async function POST(request: Request) {
  const token = await getToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  const profile = await fetchQuery(
    api.users.getCurrentProfile,
    {},
    { token },
  );

  if (!profile || !profile.permissions.isActive) {
    return NextResponse.json(
      { error: "Your account is not active." },
      { status: 403 },
    );
  }

  if (!profile.permissions.canUploadBlogs) {
    return NextResponse.json(
      { error: "Blog upload permission is disabled by the administrator." },
      { status: 403 },
    );
  }

  return NextResponse.json(
    {
      error:
        "Direct blog creation via this legacy route is disabled. Upload images via POST /api/upload and create posts via Convex.",
    },
    { status: 410 },
  );
}
