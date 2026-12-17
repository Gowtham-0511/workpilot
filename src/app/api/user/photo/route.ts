import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { fetchGraphProfilePhoto } from "@/lib/users/profilePhoto";

const cacheHeaders = { "Cache-Control": "private, max-age=3600" };

/**
 * The signed-in user's Microsoft profile photo. Reads only the session (no
 * database query), so it answers as fast as Microsoft Graph does.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return new NextResponse(null, { status: 401 });

  const token = session.accessToken;
  const photo = token ? await fetchGraphProfilePhoto(token) : null;
  if (!photo) return new NextResponse(null, { status: 204, headers: cacheHeaders });

  return new NextResponse(photo.body, {
    status: 200,
    headers: { ...cacheHeaders, "Content-Type": photo.contentType },
  });
}
