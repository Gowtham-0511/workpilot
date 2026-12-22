import { Prisma, PrismaClient } from "../generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";
import { CheckedPool } from "./database/checkedPool";

// Suppress the pg adapter concurrency deprecation warning
if (typeof process !== "undefined" && typeof process.emitWarning === "function") {
  const originalEmitWarning = process.emitWarning;
  process.emitWarning = function (warning, ...args) {
    if (
      typeof warning === "string" &&
      warning.includes("Calling client.query() when the client is already executing a query")
    ) {
      return;
    }
    if (
      warning instanceof Error &&
      warning.message.includes("Calling client.query() when the client is already executing a query")
    ) {
      return;
    }
    return (originalEmitWarning as any).call(process, warning, ...args);
  };
}

function positiveIntegerFromEnv(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaSchemaSignature: string | undefined;
};

// Hot reload must not reuse a client generated for an older database schema.
const schemaSignature = JSON.stringify(Prisma.dmmf.datamodel);

let prismaInstance: PrismaClient;

if (globalForPrisma.prisma && globalForPrisma.prismaSchemaSignature === schemaSignature) {
  prismaInstance = globalForPrisma.prisma;
} else {
  const maxConnections = positiveIntegerFromEnv("DATABASE_POOL_MAX", 10);
  const pool = new CheckedPool({
    connectionString: process.env.DATABASE_URL,
    max: maxConnections,
    // Keep a few connections open: the database is remote, and pg's default
    // 10s idle timeout made the first page after a short pause pay for new
    // TCP + TLS handshakes.
    min: Math.min(positiveIntegerFromEnv("DATABASE_POOL_MIN", 2), maxConnections),
    idleTimeoutMillis: 5 * 60_000,
    keepAlive: true,
    // Without a delay the operating system waits 2 hours before its first probe.
    keepAliveInitialDelayMillis: 10_000,
  });
  const adapter = new PrismaPg(pool);
  prismaInstance = new PrismaClient({ adapter });

  // Cached in every environment so separately bundled server chunks share one
  // pool instead of each opening its own connections.
  globalForPrisma.prisma = prismaInstance;
  globalForPrisma.prismaSchemaSignature = schemaSignature;
}

export const prisma = prismaInstance;
