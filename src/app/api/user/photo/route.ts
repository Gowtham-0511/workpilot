import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { auth } from "@/auth";

export async function GET() {
  const session = await auth();
  const user = await getCurrentUser();
  console.log("[PHOTO ROUTE] Current user:", user ? { id: user.id, email: user.email, entraObjectId: user.entraObjectId } : null);

  const token = session?.accessToken;
  if (!token) {
    console.log("[PHOTO ROUTE] No accessToken in session.");
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  console.log("[PHOTO ROUTE] Fetching photo from Microsoft Graph using delegated accessToken...");
  const photoRes = await fetch(
    "https://graph.microsoft.com/v1.0/me/photo/$value",
    { headers: { Authorization: `Bearer ${token}` } }
  );

  console.log("[PHOTO ROUTE] Microsoft Graph photo response status:", photoRes.status);
  if (!photoRes.ok) {
    const errorText = await photoRes.text().catch(() => "");
    console.log("[PHOTO ROUTE] Photo fetch failed. Error response:", errorText);
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  const contentType = photoRes.headers.get("content-type") ?? "image/jpeg";
  const buffer = await photoRes.arrayBuffer();
  console.log("[PHOTO ROUTE] Photo fetch succeeded! Content-Type:", contentType, "Length:", buffer.byteLength);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
