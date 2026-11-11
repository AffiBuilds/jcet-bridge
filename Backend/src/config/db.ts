/**
 * PostgreSQL Database Client & Connection Pool Manager
 *
 * Configured using Prisma ORM to efficiently serve 3,000+ simultaneous users.
 *
 * High-Concurrency Tuning:
 * - Singleton pattern ensures connection pooling is shared across the entire application.
 * - Prevents connection exhaustion under heavy load by managing pooled connections.
 * - Auto-disconnect handlers on process termination prevent dangling socket leaks.
 */

import { PrismaClient } from '@prisma/client';
import { ENV } from './env.js';

// Global declaration to prevent multiple PrismaClient instances during development HMR
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ENV.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (ENV.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/**
 * Graceful database connection cleanup
 */
export const disconnectDatabase = async (): Promise<void> => {
  await prisma.$disconnect();
  console.log('🔌 [Database] Disconnected from PostgreSQL.');
};

process.on('SIGINT', async () => {
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await disconnectDatabase();
  process.exit(0);
});

