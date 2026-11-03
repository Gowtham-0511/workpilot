import { Prisma, PrismaClient } from "../generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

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
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  prismaInstance = new PrismaClient({ adapter });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prismaInstance;
    globalForPrisma.prismaSchemaSignature = schemaSignature;
  }
}

export const prisma = prismaInstance;
