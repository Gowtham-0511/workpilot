import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, mock, test } from "node:test";
import type pg from "pg";
import { CheckedPool } from "./checkedPool";

/** Stands in for a pg connection; `alive = false` behaves like one dropped while idle. */
class FakeClient extends EventEmitter {
  static created: FakeClient[] = [];
  alive = true;
  // pg-pool reads these flags to decide whether a released client may be reused.
  _queryable = true;
  _ending = false;
  queries: string[] = [];
  constructor() {
    super();
    FakeClient.created.push(this);
  }
  connect(callback: (error?: Error) => void) {
    callback();
  }
  query(text: string, values?: unknown, callback?: (error: Error | null, result?: unknown) => void) {
    this.queries.push(text);
    const error = this.alive ? null : new Error("Connection terminated unexpectedly");
    if (error) this.emit("error", error);
    if (callback) return callback(error, { rows: [] });
    return error ? Promise.reject(error) : Promise.resolve({ rows: [] });
  }
  end(callback?: () => void) {
    callback?.();
    return Promise.resolve();
  }
  ref() {}
  unref() {}
}

const createPool = () => new CheckedPool({ max: 5, idleTimeoutMillis: 0, Client: FakeClient } as unknown as pg.PoolConfig);

async function openConnections(pool: CheckedPool, count: number) {
  const clients = await Promise.all(Array.from({ length: count }, () => pool.connect()));
  clients.forEach((client) => client.release());
}

beforeEach(() => {
  FakeClient.created = [];
  mock.timers.enable({ apis: ["Date"], now: 0 });
});
afterEach(() => mock.timers.reset());

test("connections that died while idle are replaced before a query uses them", async () => {
  const pool = createPool();
  await openConnections(pool, 3);
  FakeClient.created.forEach((client) => (client.alive = false));
  mock.timers.tick(60_000);

  await pool.query("SELECT name");

  assert.equal(FakeClient.created.length, 4);
  assert.deepEqual(FakeClient.created[3].queries, ["SELECT name"]);
  assert.equal(pool.totalCount, 1);
});

test("a healthy idle connection is checked once and reused", async () => {
  const pool = createPool();
  await openConnections(pool, 1);
  mock.timers.tick(60_000);

  await pool.query("SELECT name");

  assert.equal(FakeClient.created.length, 1);
  assert.deepEqual(FakeClient.created[0].queries, ["SELECT 1", "SELECT name"]);
});

test("a recently used connection skips the check, so busy pages do not slow down", async () => {
  const pool = createPool();
  await openConnections(pool, 1);
  mock.timers.tick(5_000);

  await pool.query("SELECT name");

  assert.deepEqual(FakeClient.created[0].queries, ["SELECT name"]);
});

test("one dead connection condemns the others idle since then, without checking each", async () => {
  const pool = createPool();
  await openConnections(pool, 3);
  FakeClient.created.forEach((client) => (client.alive = false));
  mock.timers.tick(60_000);

  await pool.query("SELECT name");

  const checks = FakeClient.created.flatMap((client) => client.queries).filter((text) => text === "SELECT 1");
  assert.equal(checks.length, 1);
});
