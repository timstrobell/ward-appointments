/**
 * Availability API Route
 *
 * GET /api/availability?leaderId=xxx&date=2024-01-15
 * Returns available time slots for a leader on a specific date
 * Integrates with Google Calendar to check leader's actual availability
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCalendarBusyTimes } from '@/lib/google-calendar'
import { generateTimeSlots, hasTimeConflict } from '@/lib/utils'

/**
 * GET handler - Get available time slots for a leader
 */
export async function GET(request: NextRequest) {
  try {
    // Get query parameters from URL
    const searchParams = request.nextUrl.searchParams
    const leaderId = searchParams.get('leaderId')
    const dateStr = searchParams.get('date') // Format: "2024-01-15"

    // Validate required parameters
    if (!leaderId || !dateStr) {
      return NextResponse.json(
        { error: 'leaderId and date are required' },
        { status: 400 }
      )
    }

    // Fetch leader from database
    const leader = await prisma.leader.findUnique({
      where: { id: leaderId },
      include: {
        appointments: {
          where: {
            // Get appointments for the requested date
            startTime: {
              gte: new Date(dateStr),
              lt: new Date(new Date(dateStr).getTime() + 24 * 60 * 60 * 1000),
            },
            status: {
              in: ['scheduled'], // Only active appointments
            },
          },
        },
      },
    })

    if (!leader) {
      return NextResponse.json(
        { error: 'Leader not found' },
        { status: 404 }
      )
    }

    if (!leader.isActive) {
      return NextResponse.json(
        { error: 'Leader is not accepting appointments' },
        { status: 400 }
      )
    }

    // Parse requested date
    const requestedDate = new Date(dateStr)
    const dayOfWeek = requestedDate.getDay() // 0 = Sunday, 6 = Saturday

    // Check if leader works on this day
    const workingDays = leader.workingDays.split(',').map(Number)
    if (!workingDays.includes(dayOfWeek)) {
      return NextResponse.json({
        availableSlots: [],
        message: 'Leader does not work on this day',
      })
    }

    // Generate all possible time slots for the day
    const allSlots = generateTimeSlots(
      leader.workingHoursStart,
      leader.workingHoursEnd,
      30, // Default 30-minute slots
      leader.appointmentBuffer
    )

    // Set the correct date for each slot
    const slotsWithDate = allSlots.map((slot) => {
      const dateTime = new Date(requestedDate)
      dateTime.setHours(slot.getHours(), slot.getMinutes(), 0, 0)
      return dateTime
    })

    // Get busy times from Google Calendar (if configured)
    let googleBusyTimes: Array<{ start: Date; end: Date }> = []
    if (
      leader.googleCalendarId &&
      leader.googleAccessToken &&
      leader.googleRefreshToken
    ) {
      try {
        const startOfDay = new Date(requestedDate)
        startOfDay.setHours(0, 0, 0, 0)

        const endOfDay = new Date(requestedDate)
        endOfDay.setHours(23, 59, 59, 999)

        googleBusyTimes = await getCalendarBusyTimes(
          leader.googleCalendarId,
          leader.googleAccessToken,
          leader.googleRefreshToken,
          startOfDay,
          endOfDay
        )
      } catch (error) {
        console.error('Error fetching Google Calendar busy times:', error)
        // Continue without Google Calendar integration
      }
    }

    // Filter out unavailable slots
    const availableSlots = slotsWithDate.filter((slot) => {
      const slotEnd = new Date(slot.getTime() + 30 * 60000) // 30 min later

      // Check against existing appointments in our database
      const hasAppointmentConflict = hasTimeConflict(slot, slotEnd, leader.appointments)

      // Check against Google Calendar busy times
      const hasGoogleConflict = hasTimeConflict(slot, slotEnd, googleBusyTimes)

      // Check if slot is in the past
      const isPast = slot < new Date()

      // Slot is available if no conflicts and not in the past
      return !hasAppointmentConflict && !hasGoogleConflict && !isPast
    })

    // Return available slots
    return NextResponse.json({
      availableSlots: availableSlots.map((slot) => slot.toISOString()),
      leader: {
        id: leader.id,
        name: leader.name,
        calling: leader.calling,
      },
    })
  } catch (error) {
    console.error('Error fetching availability:', error)
    return NextResponse.json(
      { error: 'Failed to fetch availability' },
      { status: 500 }
    )
  }
}
