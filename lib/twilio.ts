/**
 * Twilio SMS Integration
 *
 * This file handles all SMS messaging through Twilio
 * Used for automated reminders to ward members
 */

import twilio from 'twilio'
import { formatPhoneNumber } from './utils'

/**
 * Get Twilio client instance
 * Twilio client is authenticated using Account SID and Auth Token
 */
export function getTwilioClient() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN

  if (!accountSid || !authToken) {
    throw new Error('Twilio credentials not configured')
  }

  return twilio(accountSid, authToken)
}

/**
 * Send SMS message
 *
 * @param to - Recipient phone number (will be formatted to E.164)
 * @param message - Message text to send
 * @returns Twilio message SID for tracking
 */
export async function sendSMS(
  to: string,
  message: string
): Promise<{ sid: string; status: string; error?: string }> {
  try {
    const client = getTwilioClient()
    const fromNumber = process.env.TWILIO_PHONE_NUMBER

    if (!fromNumber) {
      throw new Error('Twilio phone number not configured')
    }

    // Format phone number to E.164 format (+1234567890)
    const formattedTo = formatPhoneNumber(to)

    // Send the message
    const twilioMessage = await client.messages.create({
      body: message,
      from: fromNumber,
      to: formattedTo,
    })

    return {
      sid: twilioMessage.sid,
      status: twilioMessage.status,
    }
  } catch (error: unknown) {
    console.error('Error sending SMS:', error)

    // Return error details for logging
    return {
      sid: '',
      status: 'failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Send appointment reminder SMS
 *
 * @param to - Recipient phone number
 * @param appointmentDetails - Details about the appointment
 */
export async function sendAppointmentReminder(
  to: string,
  appointmentDetails: {
    memberName: string
    appointmentType: string
    dateTime: Date
    leaderName: string
    confirmationUrl?: string
  }
): Promise<{ sid: string; status: string; error?: string }> {
  // Format the date nicely
  const dateStr = appointmentDetails.dateTime.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  const timeStr = appointmentDetails.dateTime.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

  // Build the message
  let message = `Hi ${appointmentDetails.memberName}, this is a reminder about your ${appointmentDetails.appointmentType} with ${appointmentDetails.leaderName} on ${dateStr} at ${timeStr}.`

  if (appointmentDetails.confirmationUrl) {
    message += ` View details: ${appointmentDetails.confirmationUrl}`
  }

  return sendSMS(to, message)
}

/**
 * Send proactive scheduling reminder
 *
 * This is used to remind members who haven't scheduled an appointment yet
 */
export async function sendSchedulingReminder(
  to: string,
  details: {
    memberName: string
    appointmentType: string
    schedulingUrl: string
    customMessage?: string
  }
): Promise<{ sid: string; status: string; error?: string }> {
  // Use custom message if provided, otherwise use default
  const message =
    details.customMessage ||
    `Hi ${details.memberName}, this is a reminder to schedule your ${details.appointmentType}. Please visit ${details.schedulingUrl} to book a time. Thank you!`

  return sendSMS(to, message)
}

/**
 * Check message delivery status
 * Useful for tracking if messages were successfully delivered
 */
export async function getMessageStatus(messageSid: string): Promise<{
  status: string
  errorCode?: string
  errorMessage?: string
}> {
  try {
    const client = getTwilioClient()
    const message = await client.messages(messageSid).fetch()

    return {
      status: message.status,
      errorCode: message.errorCode?.toString(),
      errorMessage: message.errorMessage || undefined,
    }
  } catch (error) {
    console.error('Error checking message status:', error)
    throw new Error('Failed to check message status')
  }
}
