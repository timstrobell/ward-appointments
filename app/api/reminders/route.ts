/**
 * Reminders API Route
 *
 * POST /api/reminders/send - Send automated reminders to members
 * This is typically called by a cron job or manual trigger
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendSchedulingReminder } from '@/lib/twilio'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

/**
 * POST handler - Send automated reminders
 * Finds members who need reminders and sends SMS messages
 */
export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Parse request body
    const body = await request.json()
    const { appointmentTypeId, dryRun = false } = body

    // Fetch appointment type with auto-remind settings
    const appointmentType = await prisma.appointmentType.findUnique({
      where: { id: appointmentTypeId },
    })

    if (!appointmentType) {
      return NextResponse.json(
        { error: 'Appointment type not found' },
        { status: 404 }
      )
    }

    if (!appointmentType.autoRemindEnabled) {
      return NextResponse.json(
        { error: 'Auto-reminders not enabled for this appointment type' },
        { status: 400 }
      )
    }

    // Find members who need reminders
    // Logic: Members who haven't had an appointment of this type recently
    const reminderThresholdDays = appointmentType.autoRemindDays || 30

    // Calculate cutoff date (members who haven't had appointment in X days)
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - reminderThresholdDays)

    // Find members with phone numbers who need reminders
    const membersNeedingReminders = await prisma.member.findMany({
      where: {
        phone: { not: null }, // Must have phone number
        OR: [
          // Never had this type of appointment
          {
            appointments: {
              none: {
                appointmentTypeId,
              },
            },
          },
          // Last appointment was before cutoff date
          {
            appointments: {
              every: {
                OR: [
                  { appointmentTypeId: { not: appointmentTypeId } },
                  { startTime: { lt: cutoffDate } },
                ],
              },
            },
          },
        ],
      },
      include: {
        reminders: {
          where: {
            appointmentTypeId,
            sentAt: {
              gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
            },
          },
        },
      },
    })

    // Filter out members who received a reminder recently (within 7 days)
    const membersToRemind = membersNeedingReminders.filter(
      (member) => member.reminders.length === 0
    )

    const results = {
      total: membersToRemind.length,
      sent: 0,
      failed: 0,
      errors: [] as string[],
    }

    // Send reminders
    for (const member of membersToRemind) {
      if (!member.phone) continue

      try {
        if (!dryRun) {
          // Send SMS
          const result = await sendSchedulingReminder(member.phone, {
            memberName: member.name,
            appointmentType: appointmentType.name,
            schedulingUrl: `${process.env.NEXT_PUBLIC_APP_URL}?type=${appointmentTypeId}`,
            customMessage: appointmentType.autoRemindMessage || undefined,
          })

          // Log reminder in database
          await prisma.reminder.create({
            data: {
              memberId: member.id,
              appointmentTypeId,
              type: 'sms',
              message: appointmentType.autoRemindMessage || 'Default reminder message',
              status: result.status === 'failed' ? 'failed' : 'sent',
              twilioSid: result.sid || null,
              twilioError: result.error || null,
            },
          })

          if (result.status === 'failed') {
            results.failed++
            results.errors.push(`Failed to send to ${member.name}: ${result.error}`)
          } else {
            results.sent++
          }
        } else {
          // Dry run - just count
          results.sent++
        }
      } catch (error) {
        console.error(`Error sending reminder to ${member.name}:`, error)
        results.failed++
        results.errors.push(`Error sending to ${member.name}`)
      }
    }

    return NextResponse.json({
      success: true,
      dryRun,
      appointmentType: appointmentType.name,
      ...results,
      members: dryRun ? membersToRemind.map((m) => ({ id: m.id, name: m.name, phone: m.phone })) : undefined,
    })
  } catch (error) {
    console.error('Error sending reminders:', error)
    return NextResponse.json(
      { error: 'Failed to send reminders' },
      { status: 500 }
    )
  }
}
