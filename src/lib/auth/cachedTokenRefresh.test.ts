import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { createCachedTokenRefresher } from "./cachedTokenRefresh";
import type { RefreshedMicrosoftToken } from "./refreshMicrosoftAccessToken";

const HOUR = 3600 * 1000;

function tokenExpiringAt(accessTokenExpires: number, label = "access"): RefreshedMicrosoftToken {
  return { accessToken: label, refreshToken: "rotated", accessTokenExpires };
}

describe("createCachedTokenRefresher", () => {
  it("calls the token endpoint once for repeated refreshes of the same token", async () => {
    let clock = 0;
    const refresh = mock.fn(async () => tokenExpiringAt(clock + HOUR));
    const refreshWithCache = createCachedTokenRefresher(refresh, () => clock);

    const first = await refreshWithCache("refresh-a");
    clock += 10 * 60 * 1000;
    const second = await refreshWithCache("refresh-a");

    assert.equal(refresh.mock.callCount(), 1);
    assert.equal(second, first);
  });

  it("shares one in-flight request between concurrent callers", async () => {
    const refresh = mock.fn(async () => tokenExpiringAt(HOUR));
    const refreshWithCache = createCachedTokenRefresher(refresh, () => 0);

    await Promise.all([refreshWithCache("refresh-a"), refreshWithCache("refresh-a"), refreshWithCache("refresh-a")]);

    assert.equal(refresh.mock.callCount(), 1);
  });

  it("refreshes again once the cached access token is about to expire", async () => {
    let clock = 0;
    const refresh = mock.fn(async () => tokenExpiringAt(clock + HOUR, `access-${clock}`));
    const refreshWithCache = createCachedTokenRefresher(refresh, () => clock);

    await refreshWithCache("refresh-a");
    clock = HOUR - 30 * 1000;
    const renewed = await refreshWithCache("refresh-a");

    assert.equal(refresh.mock.callCount(), 2);
    assert.equal(renewed.accessToken, `access-${HOUR - 30 * 1000}`);
  });

  it("keeps separate entries per refresh token", async () => {
    const refresh = mock.fn(async (refreshToken: string) => tokenExpiringAt(HOUR, refreshToken));
    const refreshWithCache = createCachedTokenRefresher(refresh, () => 0);

    const a = await refreshWithCache("refresh-a");
    const b = await refreshWithCache("refresh-b");

    assert.equal(refresh.mock.callCount(), 2);
    assert.equal(a.accessToken, "refresh-a");
    assert.equal(b.accessToken, "refresh-b");
  });

  it("does not retry a rejected refresh token until the retry window passes", async () => {
    let clock = 0;
    let shouldFail = true;
    const refresh = mock.fn(async () => {
      if (shouldFail) throw new Error("invalid_grant");
      return tokenExpiringAt(clock + HOUR);
    });
    const refreshWithCache = createCachedTokenRefresher(refresh, () => clock);

    await assert.rejects(() => refreshWithCache("refresh-a"), /invalid_grant/);
    clock += 60 * 1000;
    await assert.rejects(() => refreshWithCache("refresh-a"), /invalid_grant/);
    assert.equal(refresh.mock.callCount(), 1);

    shouldFail = false;
    clock += 5 * 60 * 1000;
    const token = await refreshWithCache("refresh-a");

    assert.equal(refresh.mock.callCount(), 2);
    assert.equal(token.accessToken, "access");
  });
});
