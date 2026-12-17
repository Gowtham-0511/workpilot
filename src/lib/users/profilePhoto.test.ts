import assert from "node:assert/strict";
import test from "node:test";
import { fetchGraphProfilePhoto } from "./profilePhoto";

function fakeFetch(response: Response | Error): typeof fetch {
  return (async () => {
    if (response instanceof Error) throw response;
    return response;
  }) as typeof fetch;
}

test("returns the photo bytes and content type from Microsoft Graph", async () => {
  const photo = await fetchGraphProfilePhoto("token", fakeFetch(new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/png" } })));
  assert.equal(photo?.contentType, "image/png");
  assert.deepEqual(new Uint8Array(photo!.body), new Uint8Array([1, 2, 3]));
});

test("sends the delegated token to Graph", async () => {
  let authorization: string | null = null;
  const capture = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    authorization = new Headers(init?.headers).get("authorization");
    return new Response(new Uint8Array([1]));
  }) as typeof fetch;
  await fetchGraphProfilePhoto("abc", capture);
  assert.equal(authorization, "Bearer abc");
});

test("a user without a photo gets null, not an error", async () => {
  assert.equal(await fetchGraphProfilePhoto("token", fakeFetch(new Response(null, { status: 404 }))), null);
});

test("Graph failures and timeouts return null instead of throwing", async () => {
  const original = console.warn;
  console.warn = () => {};
  try {
    assert.equal(await fetchGraphProfilePhoto("token", fakeFetch(new Response("denied", { status: 401 }))), null);
    assert.equal(await fetchGraphProfilePhoto("token", fakeFetch(new DOMException("timed out", "TimeoutError") as unknown as Error)), null);
  } finally {
    console.warn = original;
  }
});
