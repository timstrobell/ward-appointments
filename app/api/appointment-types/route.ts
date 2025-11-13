/**
 * Appointment Types API Route
 *
 * GET /api/appointment-types - Get all active appointment types
 * This is used on the public landing page to show available appointment types
 */

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

/**
 * GET handler - Fetch all active appointment types
 * Returns array of appointment types with their details
 */
export async function GET() {
  try {
    // Query database for all active appointment types
    const appointmentTypes = await prisma.appointmentType.findMany({
      where: {
        isActive: true, // Only show active types
      },
      // Include count of available leaders for each type
      include: {
        leaderAppointmentTypes: {
          where: {
            leader: {
              isActive: true, // Only count active leaders
            },
          },
          select: {
            leader: {
              select: {
                id: true,
                name: true,
                calling: true,
              },
            },
          },
        },
      },
      // Sort alphabetically
      orderBy: {
        name: 'asc',
      },
    })

    // Return as JSON
    return NextResponse.json(appointmentTypes)
  } catch (error) {
    console.error('Error fetching appointment types:', error)

    // Return error response
    return NextResponse.json(
      { error: 'Failed to fetch appointment types' },
      { status: 500 }
    )
  }
}
