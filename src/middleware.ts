import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
import { NextResponse } from "next/server";
import { withBasePath } from "@/lib/basePath";

const { auth } = NextAuth(authConfig);

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * When AUTH_URL is set, Auth.js rebuilds the request from a raw URL string and
 * Next.js' basePath stripping is lost, so the pathname may still carry the
 * "/chronos" prefix. Normalise to the app-relative path either way.
 */
function appPathname(pathname: string): string {
  if (basePath && (pathname === basePath || pathname.startsWith(`${basePath}/`))) {
    return pathname.slice(basePath.length) || "/";
  }
  return pathname;
}

export default auth((req) => {
  const pathname = appPathname(req.nextUrl.pathname);
  const isAuthenticated = !!req.auth;

  if (pathname.startsWith("/dashboard") && !isAuthenticated) {
    return NextResponse.redirect(new URL(withBasePath("/login"), req.nextUrl.origin));
  }

  if (pathname === "/login" && isAuthenticated) {
    return NextResponse.redirect(new URL(withBasePath("/dashboard"), req.nextUrl.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
