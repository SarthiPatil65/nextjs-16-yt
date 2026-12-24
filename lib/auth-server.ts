import { getToken as getTokenNextjs } from "@convex-dev/better-auth/nextjs";
import { cookies } from "next/headers";

import { createAuth } from "@/convex/auth";

export async function getToken(request?: Request): Promise<string | undefined> {
  // 1. Explicit Authorization header if provided
  const authHeader = request?.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) {
      return bearer;
    }
  }

  // 2. Official @convex-dev/better-auth cookie lookup
  const token = await getTokenNextjs(createAuth);
  if (token) {
    return token;
  }

  // 3. Handle secure/insecure JWT cookie name mismatch
  const cookieStore = await cookies();
  const cookieJwt
    = cookieStore.get("__Secure-better-auth.convex_jwt")?.value
      ?? cookieStore.get("better-auth.convex_jwt")?.value;
  if (cookieJwt) {
    return cookieJwt;
  }

  // 4. Exchange active Better Auth session cookie for a fresh Convex JWT
  const cookieHeader
    = request?.headers.get("cookie")
      ?? cookieStore
        .getAll()
        .map(c => `${c.name}=${c.value}`)
        .join("; ");

  if (!cookieHeader) {
    return undefined;
  }

  const convexSiteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL?.replace(
    /\/+$/,
    "",
  );
  if (!convexSiteUrl) {
    return undefined;
  }

  try {
    const response = await fetch(`${convexSiteUrl}/api/auth/convex/token`, {
      method: "GET",
      headers: {
        cookie: cookieHeader,
        accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return undefined;
    }

    const data = (await response.json()) as { token?: string };
    return data.token;
  }
  catch {
    return undefined;
  }
}
