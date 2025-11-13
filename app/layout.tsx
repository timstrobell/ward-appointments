/**
 * Root Layout
 *
 * This is the main layout that wraps all pages in the application
 * It includes global styles, fonts, and providers
 */

import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { Providers } from "./providers"

// Load Inter font from Google Fonts
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
})

// Metadata for SEO and browser display
export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_WARD_NAME + " - Appointment Scheduler" || "Ward Appointment Scheduler",
  description: "Schedule appointments with ward leaders",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased bg-gray-50`}>
        {/* Providers wrap the app with React Query and other context providers */}
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
