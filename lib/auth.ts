/**
 * NextAuth Configuration
 *
 * Handles authentication for ward leaders
 * Uses Google OAuth for sign-in
 */

import { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import { prisma } from '@/lib/prisma'

/**
 * NextAuth configuration object
 * This defines how authentication works in the app
 */
export const authOptions: NextAuthOptions = {
  // Authentication providers (how users can sign in)
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      // Request additional scopes for Google Calendar access
      authorization: {
        params: {
          scope:
            'openid email profile https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events',
          access_type: 'offline', // Get refresh token
          prompt: 'consent', // Force consent screen to get refresh token
        },
      },
    }),
  ],

  // Callbacks allow you to control what happens at various stages of auth
  callbacks: {
    /**
     * signIn callback
     * Determines if a user is allowed to sign in
     * Only allow sign in if the user is a registered leader
     */
    async signIn({ user, account }) {
      if (!user.email) return false

      // Check if this email belongs to a registered leader
      const leader = await prisma.leader.findUnique({
        where: { email: user.email },
      })

      // Only allow sign in if they're a registered leader
      if (!leader) {
        return false // Reject sign in
      }

      // Store Google OAuth tokens for calendar access
      if (account?.provider === 'google' && account.access_token) {
        await prisma.leader.update({
          where: { email: user.email },
          data: {
            googleAccessToken: account.access_token,
            googleRefreshToken: account.refresh_token || leader.googleRefreshToken,
            googleTokenExpiresAt: account.expires_at
              ? new Date(account.expires_at * 1000)
              : null,
          },
        })
      }

      return true // Allow sign in
    },

    /**
     * jwt callback
     * Add custom data to the JWT token
     */
    async jwt({ token, user }) {
      // On initial sign in, add leader ID to token
      if (user) {
        const leader = await prisma.leader.findUnique({
          where: { email: user.email! },
        })
        if (leader) {
          token.leaderId = leader.id
          token.calling = leader.calling
        }
      }
      return token
    },

    /**
     * session callback
     * Add custom data to the session object
     * This data is available on the client side
     */
    async session({ session, token }) {
      if (session.user) {
        // Add leader ID and calling to session
        session.user.leaderId = token.leaderId as string
        session.user.calling = token.calling as string
      }
      return session
    },
  },

  // Custom pages
  pages: {
    signIn: '/auth/signin', // Custom sign-in page
    error: '/auth/error', // Error page
  },

  // Session strategy - use JWT for serverless compatibility
  session: {
    strategy: 'jwt',
  },

  // Enable debug mode in development
  debug: process.env.NODE_ENV === 'development',
}
