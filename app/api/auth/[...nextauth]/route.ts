/**
 * NextAuth API Route Handler
 *
 * This file creates the authentication endpoints:
 * - /api/auth/signin
 * - /api/auth/signout
 * - /api/auth/callback
 * - etc.
 */

import NextAuth from 'next-auth'
import { authOptions } from '@/lib/auth'

// Create the NextAuth handler with our configuration
const handler = NextAuth(authOptions)

// Export as both GET and POST handlers (required for Next.js 14 App Router)
export { handler as GET, handler as POST }
