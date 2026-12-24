import type { NextRequest } from "next/server";

import { getSessionCookie } from "better-auth/cookies";
import { NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Keep dedicated login and account request pages publicly accessible
  if (
    pathname === "/admin/login"
    || pathname === "/user/login"
    || pathname === "/user/request"
  ) {
    return NextResponse.next();
  }

  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie) {
    const redirectPath = pathname.startsWith("/admin")
      ? "/admin/login"
      : "/user/login";
    return NextResponse.redirect(new URL(redirectPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/create",
    "/my-blogs",
    "/account",
    "/admin",
    "/admin/:path*",
  ],
};
