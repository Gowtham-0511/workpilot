import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { DynamicServerError } from "next/dist/client/components/hooks-server-context";

// The session and database are replaced before getCurrentUser loads.
const load = createRequire(__filename);
let readSession: () => Promise<unknown> = async () => null;

function replaceModule(id: string, exports: unknown) {
  const filename = load.resolve(id);
  load.cache[filename] = { id: filename, filename, loaded: true, exports } as NodeJS.Module;
}

replaceModule("../../auth.ts", { auth: () => readSession() });
replaceModule("../prisma.ts", { prisma: { user: { findUnique: async () => ({ id: "user-1" }) } } });

const { getCurrentUser } = load("../auth.ts") as typeof import("../auth");

test("the signal that a page needs a live request reaches Next.js, so it is not prerendered signed out", async () => {
  const signal = new DynamicServerError("headers");
  readSession = async () => { throw signal; };
  await assert.rejects(getCurrentUser(), (error) => error === signal);
});

test("an authentication error is treated as a missing session", async () => {
  readSession = async () => { throw new Error("session is invalid"); };
  assert.equal(await getCurrentUser(), null);
});

test("a valid session resolves to its user", async () => {
  readSession = async () => ({ user: { id: "user-1" } });
  assert.equal((await getCurrentUser())?.id, "user-1");
});
