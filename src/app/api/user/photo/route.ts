import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

async function getAppAccessToken(): Promise<string | null> {
  const tenantId = process.env.AZURE_AD_TENANT_ID;
  const clientId = process.env.AZURE_AD_CLIENT_ID;
  const clientSecret = process.env.AZURE_AD_CLIENT_SECRET;

  if (!tenantId || !clientId || !clientSecret) return null;

  const res = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
        scope: "https://graph.microsoft.com/.default",
      }),
    }
  );

  if (!res.ok) return null;
  const data = await res.json();
  return data.access_token ?? null;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user?.entraObjectId) {
    return new NextResponse(null, { status: 404 });
  }

  const token = await getAppAccessToken();
  if (!token) {
    return new NextResponse(null, { status: 503 });
  }

  const photoRes = await fetch(
    `https://graph.microsoft.com/v1.0/users/${user.entraObjectId}/photo/$value`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!photoRes.ok) {
    return new NextResponse(null, { status: 404 });
  }

  const contentType = photoRes.headers.get("content-type") ?? "image/jpeg";
  const buffer = await photoRes.arrayBuffer();

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
