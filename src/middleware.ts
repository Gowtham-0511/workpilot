import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "workpilot-super-secret-key-change-in-production"
);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("session")?.value;

  // Verify the JWT token
  let sessionPayload = null;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET, {
        algorithms: ["HS256"],
      });
      sessionPayload = payload;
    } catch (error) {
      // Token is invalid/expired
    }
  }

  // 1. If trying to access dashboard routes and not logged in, redirect to login
  if (pathname.startsWith("/dashboard")) {
    if (!sessionPayload) {
      const loginUrl = new URL("/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 2. If trying to access login page and already logged in, redirect to dashboard
  if (pathname === "/login") {
    if (sessionPayload) {
      const dashboardUrl = new URL("/dashboard", request.url);
      return NextResponse.redirect(dashboardUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
