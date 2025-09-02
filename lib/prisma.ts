/**
 * @fileoverview This file is responsible for creating and exporting a singleton instance of the Prisma Client.
 * This pattern is crucial in a serverless environment like Next.js to prevent exhausting the database
 * connection limit. By storing the Prisma Client instance on the global object in development, we ensure
 * that a new instance is not created on every hot reload.
 */

import { PrismaClient } from "@prisma/client";

// A type assertion to add the `prisma` property to the global object.
const globalForPrisma = global as unknown as { prisma: PrismaClient };

// Export a singleton instance of the Prisma Client.
// If an instance already exists on the global object, use it. Otherwise, create a new one.
// This prevents creating multiple instances of Prisma Client in development due to hot reloading.
export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    // Configure logging to show warnings and errors.
    log: ["error", "warn"],
  });

// In non-production environments, store the created prisma instance on the global object.
// This ensures that the same instance is reused across hot reloads.
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
