const graphPhotoUrl = "https://graph.microsoft.com/v1.0/me/photo/$value";
const graphTimeoutMs = 5000;

export type ProfilePhoto = { contentType: string; body: ArrayBuffer } | null;

/**
 * Fetches the signed-in user's photo from Microsoft Graph with their delegated
 * token. Returns null when there is no photo or Graph cannot be reached. Logs
 * only the status of unexpected failures: no user identifiers, no Graph body.
 */
export async function fetchGraphProfilePhoto(
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ProfilePhoto> {
  try {
    const response = await fetchImpl(graphPhotoUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(graphTimeoutMs),
    });
    if (!response.ok) {
      // 404 just means the user has not set a photo.
      if (response.status !== 404) console.warn("Profile photo: Microsoft Graph returned status", response.status);
      return null;
    }
    return {
      contentType: response.headers.get("content-type") ?? "image/jpeg",
      body: await response.arrayBuffer(),
    };
  } catch (error) {
    console.warn("Profile photo: Microsoft Graph request failed:", error instanceof Error ? error.name : "unknown error");
    return null;
  }
}
