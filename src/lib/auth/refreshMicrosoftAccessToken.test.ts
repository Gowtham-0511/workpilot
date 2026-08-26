import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { refreshMicrosoftAccessToken } from "./refreshMicrosoftAccessToken";

const config = {
  tenantId: "tenant-123",
  clientId: "client-123",
  clientSecret: "secret-123",
};

describe("refreshMicrosoftAccessToken", () => {
  it("returns the new access token, refresh token, and expiry on success", async () => {
    const fetchFn = mock.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => ({
      ok: true,
      status: 200,
      json: async () => ({
        access_token: "new-access-token",
        refresh_token: "new-refresh-token",
        expires_in: 3600,
      }),
    }));

    const before = Date.now();
    const result = await refreshMicrosoftAccessToken("old-refresh-token", {
      ...config,
      fetchFn: fetchFn as unknown as typeof fetch,
    });

    assert.equal(result.accessToken, "new-access-token");
    assert.equal(result.refreshToken, "new-refresh-token");
    assert.ok(result.accessTokenExpires >= before + 3600 * 1000);

    assert.equal(fetchFn.mock.callCount(), 1);
    const [url, init] = fetchFn.mock.calls[0].arguments;
    assert.equal(
      url,
      "https://login.microsoftonline.com/tenant-123/oauth2/v2.0/token"
    );
    const body = init?.body as URLSearchParams;
    assert.equal(body.get("grant_type"), "refresh_token");
    assert.equal(body.get("refresh_token"), "old-refresh-token");
  });

  it("falls back to the previous refresh token when Entra ID doesn't rotate it", async () => {
    const fetchFn = mock.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        access_token: "new-access-token",
        expires_in: 3600,
      }),
    })) as unknown as typeof fetch;

    const result = await refreshMicrosoftAccessToken("old-refresh-token", {
      ...config,
      fetchFn,
    });

    assert.equal(result.refreshToken, "old-refresh-token");
  });

  it("throws when the token endpoint returns an error", async () => {
    const fetchFn = mock.fn(async () => ({
      ok: false,
      status: 400,
      json: async () => ({
        error: "invalid_grant",
        error_description: "Refresh token has expired",
      }),
    })) as unknown as typeof fetch;

    await assert.rejects(
      () => refreshMicrosoftAccessToken("expired-refresh-token", { ...config, fetchFn }),
      /invalid_grant/
    );
  });
});
