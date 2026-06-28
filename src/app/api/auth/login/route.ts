import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const clientId = process.env.AZURE_AD_CLIENT_ID;
  const tenantId = process.env.AZURE_AD_TENANT_ID;

  if (!clientId || !tenantId) {
    return NextResponse.json(
      { error: "Azure AD configuration is missing in environment variables." },
      { status: 500 }
    );
  }

  // Determine redirect URI based on the request host
  const url = new URL(request.url);
  const redirectUri = `${url.protocol}//${url.host}/api/auth/callback`;

  // Microsoft Entra ID Authorization Endpoint
  const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?` +
    new URLSearchParams({
      client_id: clientId,
      response_type: "code",
      redirect_uri: redirectUri,
      response_mode: "query",
      scope: "openid profile email User.Read",
      state: "workpilot-auth-state", // Can be randomized/secured if needed
    }).toString();

  return NextResponse.redirect(authUrl);
}
