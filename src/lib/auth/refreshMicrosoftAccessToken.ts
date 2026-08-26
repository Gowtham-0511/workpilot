/**
 * Refreshes a Microsoft Entra ID delegated access token using the OAuth2
 * refresh_token grant. Entra ID access tokens are short-lived (~60-90 min)
 * and are never reissued automatically, so the JWT session callback must
 * call this once the stored token has expired.
 */
export interface RefreshedMicrosoftToken {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
}

export interface MicrosoftTokenEndpointResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export async function refreshMicrosoftAccessToken(
  refreshToken: string,
  config: {
    tenantId: string;
    clientId: string;
    clientSecret: string;
    fetchFn?: typeof fetch;
  }
): Promise<RefreshedMicrosoftToken> {
  const fetchFn = config.fetchFn ?? fetch;

  const response = await fetchFn(
    `https://login.microsoftonline.com/${config.tenantId}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        scope: "openid profile email offline_access User.Read",
      }),
    }
  );

  const data = (await response.json()) as MicrosoftTokenEndpointResponse;

  if (!response.ok || !data.access_token) {
    throw new Error(
      `Failed to refresh Microsoft access token: ${data.error ?? response.status} ${data.error_description ?? ""}`.trim()
    );
  }

  return {
    accessToken: data.access_token,
    // Entra ID may omit refresh_token on renewal if it hasn't rotated; keep the old one in that case.
    refreshToken: data.refresh_token ?? refreshToken,
    accessTokenExpires: Date.now() + (data.expires_in ?? 0) * 1000,
  };
}
