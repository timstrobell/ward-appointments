/**
 * Google Calendar API Integration
 *
 * This file handles all interactions with Google Calendar API
 * Used to check leader availability and create calendar events
 */

import { google } from 'googleapis'
import { OAuth2Client } from 'google-auth-library'

/**
 * Create OAuth2 client for Google API
 */
export function getOAuth2Client(): OAuth2Client {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.NEXTAUTH_URL}/api/auth/callback/google`
  )
}

/**
 * Get fresh access token using refresh token
 * Google access tokens expire after 1 hour, so we refresh them as needed
 */
export async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string
  expiresAt: Date
}> {
  const oauth2Client = getOAuth2Client()
  oauth2Client.setCredentials({
    refresh_token: refreshToken,
  })

  // Request new access token
  const { credentials } = await oauth2Client.refreshAccessToken()

  return {
    accessToken: credentials.access_token!,
    expiresAt: new Date(credentials.expiry_date!),
  }
}

/**
 * Get calendar client with valid credentials
 */
export async function getCalendarClient(
  accessToken: string,
  refreshToken: string
): Promise<ReturnType<typeof google.calendar>> {
  const oauth2Client = getOAuth2Client()

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
  })

  return google.calendar({ version: 'v3', auth: oauth2Client })
}

/**
 * Get busy times from Google Calendar
 * Returns array of time ranges when the calendar is busy
 */
export async function getCalendarBusyTimes(
  calendarId: string,
  accessToken: string,
  refreshToken: string,
  startDate: Date,
  endDate: Date
): Promise<Array<{ start: Date; end: Date }>> {
  try {
    const calendar = await getCalendarClient(accessToken, refreshToken)

    // Use FreeBusy API to check when calendar is occupied
    const response = await calendar.freebusy.query({
      requestBody: {
        timeMin: startDate.toISOString(),
        timeMax: endDate.toISOString(),
        items: [{ id: calendarId }],
      },
    })

    const busySlots = response.data.calendars?.[calendarId]?.busy || []

    // Convert to Date objects
    return busySlots.map((slot) => ({
      start: new Date(slot.start!),
      end: new Date(slot.end!),
    }))
  } catch (error) {
    console.error('Error fetching calendar busy times:', error)
    throw new Error('Failed to check calendar availability')
  }
}

/**
 * Create a calendar event
 * Returns the created event ID
 */
export async function createCalendarEvent(
  calendarId: string,
  accessToken: string,
  refreshToken: string,
  event: {
    summary: string
    description?: string
    startTime: Date
    endTime: Date
    attendeeEmail?: string
  }
): Promise<string> {
  try {
    const calendar = await getCalendarClient(accessToken, refreshToken)

    const response = await calendar.events.insert({
      calendarId,
      requestBody: {
        summary: event.summary,
        description: event.description,
        start: {
          dateTime: event.startTime.toISOString(),
          timeZone: 'America/Denver', // Mountain Time (adjust for your ward)
        },
        end: {
          dateTime: event.endTime.toISOString(),
          timeZone: 'America/Denver',
        },
        attendees: event.attendeeEmail
          ? [{ email: event.attendeeEmail }]
          : undefined,
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'email', minutes: 24 * 60 }, // 1 day before
            { method: 'popup', minutes: 30 }, // 30 minutes before
          ],
        },
      },
    })

    return response.data.id!
  } catch (error) {
    console.error('Error creating calendar event:', error)
    throw new Error('Failed to create calendar event')
  }
}

/**
 * Delete a calendar event
 */
export async function deleteCalendarEvent(
  calendarId: string,
  accessToken: string,
  refreshToken: string,
  eventId: string
): Promise<void> {
  try {
    const calendar = await getCalendarClient(accessToken, refreshToken)

    await calendar.events.delete({
      calendarId,
      eventId,
    })
  } catch (error) {
    console.error('Error deleting calendar event:', error)
    throw new Error('Failed to delete calendar event')
  }
}

/**
 * Update a calendar event
 */
export async function updateCalendarEvent(
  calendarId: string,
  accessToken: string,
  refreshToken: string,
  eventId: string,
  updates: {
    summary?: string
    description?: string
    startTime?: Date
    endTime?: Date
  }
): Promise<void> {
  try {
    const calendar = await getCalendarClient(accessToken, refreshToken)

    await calendar.events.patch({
      calendarId,
      eventId,
      requestBody: {
        summary: updates.summary,
        description: updates.description,
        start: updates.startTime
          ? {
              dateTime: updates.startTime.toISOString(),
              timeZone: 'America/Denver',
            }
          : undefined,
        end: updates.endTime
          ? {
              dateTime: updates.endTime.toISOString(),
              timeZone: 'America/Denver',
            }
          : undefined,
      },
    })
  } catch (error) {
    console.error('Error updating calendar event:', error)
    throw new Error('Failed to update calendar event')
  }
}
