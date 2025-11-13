/**
 * Prisma Client Singleton
 *
 * This file creates a single instance of PrismaClient to be reused across the application.
 * In development, hot reloading can create multiple instances, which exhausts database connections.
 * This pattern prevents that issue.
 */

import { PrismaClient } from '@prisma/client'

// Define a global type for Prisma to prevent TypeScript errors
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

/**
 * Create or reuse a Prisma Client instance
 * In development: Store on global object to survive hot reloads
 * In production: Create new instance
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })

// Store in global for development hot reloading
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

export default prisma
