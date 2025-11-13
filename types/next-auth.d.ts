/**
 * TypeScript type extensions for NextAuth
 *
 * This file extends the default NextAuth types to include our custom fields
 * TypeScript will now know about leaderId and calling in the session
 */

import 'next-auth'
import 'next-auth/jwt'

// Extend the built-in session type
declare module 'next-auth' {
  interface Session {
    user: {
      id?: string
      email?: string | null
      name?: string | null
      image?: string | null
      // Our custom fields
      leaderId: string
      calling: string
    }
  }
}

// Extend the built-in JWT type
declare module 'next-auth/jwt' {
  interface JWT {
    leaderId?: string
    calling?: string
  }
}
