import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { encrypt } from "../../../../lib/auth";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");

  const url = new URL(request.url);
  const redirectUri = `${url.protocol}//${url.host}/api/auth/callback`;

  if (error) {
    console.error("Microsoft Login Error:", error, errorDescription);
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(errorDescription || error)}`, request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=No+authorization+code+returned", request.url));
  }

  const clientId = process.env.AZURE_AD_CLIENT_ID;
  const clientSecret = process.env.AZURE_AD_CLIENT_SECRET;
  const tenantId = process.env.AZURE_AD_TENANT_ID;

  if (!clientId || !clientSecret || !tenantId) {
    return NextResponse.redirect(new URL("/login?error=Azure+AD+configuration+missing", request.url));
  }

  try {
    // 1. Exchange Auth Code for Access Token
    const tokenResponse = await fetch(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: redirectUri,
        }),
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error("Token Exchange Error:", tokenData);
      return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(tokenData.error_description || "Token exchange failed")}`, request.url));
    }

    const { access_token } = tokenData;

    // 2. Fetch User Profile from Microsoft Graph API
    const profileResponse = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    });

    if (!profileResponse.ok) {
      const profileError = await profileResponse.text();
      console.error("Microsoft Graph API Error:", profileError);
      return NextResponse.redirect(new URL("/login?error=Failed+to+fetch+user+profile+from+Microsoft", request.url));
    }

    const profileData = await profileResponse.json();
    const email = (profileData.mail || profileData.userPrincipalName || "").toLowerCase();
    const entraObjectId = profileData.id;

    if (!email) {
      return NextResponse.redirect(new URL("/login?error=No+email+associated+with+Microsoft+account", request.url));
    }

    // 3. Find user in the database
    let user = await prisma.user.findUnique({
      where: { email },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    // If user exists but entraObjectId is not set, update it
    if (user && !user.entraObjectId) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { entraObjectId },
        include: {
          userRoles: {
            include: {
              role: true,
            },
          },
        },
      });
    }

    if (!user) {
      return NextResponse.redirect(
        new URL(
          `/login?error=Unauthorized+user.+The+email+${encodeURIComponent(email)}+is+not+registered+in+Workpilot.`,
          request.url
        )
      );
    }

    // 4. Create session and set cookie
    const roles = user.userRoles.map((ur) => ur.role.name);
    const sessionToken = await encrypt({
      userId: user.id,
      email: user.email,
      roles,
    });

    const response = NextResponse.redirect(new URL("/dashboard", request.url));
    
    // Set cookie valid for 24 hours
    response.cookies.set("session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 hours
      path: "/",
    });

    return response;
  } catch (err: any) {
    console.error("Authentication callback error:", err);
    return NextResponse.redirect(new URL("/login?error=An+unexpected+error+occurred+during+login", request.url));
  }
}
