/**
 * Appointments API Route
 *
 * POST /api/appointments - Book a new appointment
 * GET /api/appointments - Get appointments (for admin dashboard)
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createCalendarEvent } from '@/lib/google-calendar'
import { sendAppointmentReminder } from '@/lib/twilio'

/**
 * POST handler - Book a new appointment
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json()
    const {
      leaderId,
      appointmentTypeId,
      startTime,
      memberName,
      memberEmail,
      memberPhone,
      notes,
    } = body

    // Validate required fields
    if (!leaderId || !appointmentTypeId || !startTime || !memberName) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Fetch leader and appointment type
    const [leader, appointmentType] = await Promise.all([
      prisma.leader.findUnique({
        where: { id: leaderId },
      }),
      prisma.appointmentType.findUnique({
        where: { id: appointmentTypeId },
      }),
    ])

    if (!leader || !appointmentType) {
      return NextResponse.json(
        { error: 'Leader or appointment type not found' },
        { status: 404 }
      )
    }

    // Calculate end time based on appointment duration
    const start = new Date(startTime)
    const end = new Date(start.getTime() + appointmentType.duration * 60000)

    // Check for conflicts with existing appointments
    const conflictingAppointment = await prisma.appointment.findFirst({
      where: {
        leaderId,
        status: 'scheduled',
        AND: [
          { startTime: { lt: end } },
          { endTime: { gt: start } },
        ],
      },
    })

    if (conflictingAppointment) {
      return NextResponse.json(
        { error: 'Time slot is no longer available' },
        { status: 409 }
      )
    }

    // Find or create member record
    let member = null
    if (memberPhone || memberEmail) {
      // Try to find existing member
      member = await prisma.member.findFirst({
        where: {
          OR: [
            memberPhone ? { phone: memberPhone } : {},
            memberEmail ? { email: memberEmail } : {},
          ],
        },
      })

      // Create new member if not found
      if (!member) {
        member = await prisma.member.create({
          data: {
            name: memberName,
            email: memberEmail,
            phone: memberPhone,
          },
        })
      }
    }

    // Create the appointment
    const appointment = await prisma.appointment.create({
      data: {
        leaderId,
        appointmentTypeId,
        memberId: member?.id,
        startTime: start,
        endTime: end,
        notes,
        status: 'scheduled',
      },
      include: {
        leader: true,
        appointmentType: true,
        member: true,
      },
    })

    // Create Google Calendar event if leader has calendar configured
    let googleEventId = null
    if (
      leader.googleCalendarId &&
      leader.googleAccessToken &&
      leader.googleRefreshToken
    ) {
      try {
        googleEventId = await createCalendarEvent(
          leader.googleCalendarId,
          leader.googleAccessToken,
          leader.googleRefreshToken,
          {
            summary: `${appointmentType.name} - ${memberName}`,
            description: notes || `Appointment with ${memberName}`,
            startTime: start,
            endTime: end,
            attendeeEmail: memberEmail,
          }
        )

        // Update appointment with Google event ID
        await prisma.appointment.update({
          where: { id: appointment.id },
          data: { googleEventId },
        })
      } catch (error) {
        console.error('Error creating Google Calendar event:', error)
        // Continue even if calendar creation fails
      }
    }

    // Send SMS confirmation if member has phone number
    if (memberPhone) {
      try {
        await sendAppointmentReminder(memberPhone, {
          memberName,
          appointmentType: appointmentType.name,
          dateTime: start,
          leaderName: leader.name,
        })
      } catch (error) {
        console.error('Error sending SMS confirmation:', error)
        // Continue even if SMS fails
      }
    }

    // Return success response
    return NextResponse.json({
      success: true,
      appointment: {
        id: appointment.id,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        leader: {
          name: leader.name,
          calling: leader.calling,
        },
        appointmentType: {
          name: appointmentType.name,
        },
      },
    })
  } catch (error) {
    console.error('Error creating appointment:', error)
    return NextResponse.json(
      { error: 'Failed to create appointment' },
      { status: 500 }
    )
  }
}

/**
 * GET handler - Get appointments for admin dashboard
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const leaderId = searchParams.get('leaderId')
    const status = searchParams.get('status')

    // Build query
    const where: any = {}
    if (leaderId) where.leaderId = leaderId
    if (status) where.status = status

    // Fetch appointments
    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        leader: true,
        appointmentType: true,
        member: true,
      },
      orderBy: {
        startTime: 'asc',
      },
      take: 100, // Limit to 100 results
    })

    return NextResponse.json(appointments)
  } catch (error) {
    console.error('Error fetching appointments:', error)
    return NextResponse.json(
      { error: 'Failed to fetch appointments' },
      { status: 500 }
    )
  }
}
