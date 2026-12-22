import pg from "pg";

/** Connections idle for longer than this are checked before they are used again. */
const CHECK_AFTER_IDLE_MS = 20_000;
const CHECK_TIMEOUT_MS = 3_000;

type ConnectCallback = (
  error: Error | undefined,
  client: pg.PoolClient | undefined,
  release: (error?: Error | boolean) => void
) => void;

/**
 * A pg pool that never hands out a connection that died while idle.
 *
 * The database is remote: a sleeping computer, a Wi-Fi change or a firewall can
 * drop idle connections without telling us, and the next query then fails with
 * "Connection terminated unexpectedly". pool.query() borrows through connect(),
 * so checking here covers plain queries and transactions alike.
 */
export class CheckedPool extends pg.Pool {
  private readonly releasedAt = new WeakMap<object, number>();
  /** Start of the last failed check: whatever killed that connection likely killed others idle then. */
  private lastFailedCheckAt = -Infinity;

  constructor(config: pg.PoolConfig) {
    super(config);
    this.on("release", (_error, client) => this.releasedAt.set(client, Date.now()));
  }

  connect(): Promise<pg.PoolClient>;
  connect(callback: ConnectCallback): void;
  connect(callback?: ConnectCallback): Promise<pg.PoolClient> | void {
    const borrowed = this.borrowLiveClient();
    if (!callback) return borrowed;
    borrowed.then(
      (client) => callback(undefined, client, client.release.bind(client)),
      (error: Error) => callback(error, undefined, () => undefined)
    );
  }

  private async borrowLiveClient(): Promise<pg.PoolClient> {
    // Ends because every rejected client removes one connection, and new ones are not checked.
    for (;;) {
      const client = await super.connect();
      const releasedAt = this.releasedAt.get(client);
      if (releasedAt === undefined || Date.now() - releasedAt < CHECK_AFTER_IDLE_MS) return client;
      // Replace the rest at once, rather than waiting for each dead connection to time out in turn.
      if (releasedAt >= this.lastFailedCheckAt) {
        const checkedAt = Date.now();
        if (await isAlive(client)) return client;
        this.lastFailedCheckAt = checkedAt;
      }
      client.release(true);
    }
  }
}

async function isAlive(client: pg.PoolClient): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  // A dying client also emits "error", which would crash the process if nobody listened.
  // The listener stays on a dead client on purpose: it can emit again while closing.
  const ignoreError = () => undefined;
  client.on("error", ignoreError);
  try {
    await Promise.race([
      client.query("SELECT 1"),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Connection check timed out")), CHECK_TIMEOUT_MS);
      }),
    ]);
    client.off("error", ignoreError);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
