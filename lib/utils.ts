/**
 * Utility Functions
 *
 * Common helper functions used throughout the application
 */

import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * cn() - Merge Tailwind CSS classes intelligently
 *
 * This function combines clsx (for conditional classes) and tailwind-merge
 * (to properly merge Tailwind classes without conflicts)
 *
 * Example:
 *   cn('px-4 py-2', isActive && 'bg-blue-500', 'px-6')
 *   // Result: 'py-2 bg-blue-500 px-6' (px-4 is overridden by px-6)
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format phone number to E.164 format for Twilio
 * E.164 is the international standard: +[country code][number]
 *
 * Example: "801-555-1234" -> "+18015551234"
 */
export function formatPhoneNumber(phone: string): string {
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '')

  // Add +1 for US numbers if not present
  if (digits.length === 10) {
    return `+1${digits}`
  }

  // Already has country code
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`
  }

  // Return as-is if already formatted
  return phone.startsWith('+') ? phone : `+${digits}`
}

/**
 * Calculate age from birthdate
 */
export function calculateAge(birthdate: Date): number {
  const today = new Date()
  let age = today.getFullYear() - birthdate.getFullYear()
  const monthDiff = today.getMonth() - birthdate.getMonth()

  // Adjust if birthday hasn't occurred this year yet
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthdate.getDate())) {
    age--
  }

  return age
}

/**
 * Format date for display
 * Example: "Monday, January 15, 2024 at 2:30 PM"
 */
export function formatAppointmentDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

/**
 * Check if a time slot conflicts with existing appointments
 */
export function hasTimeConflict(
  newStart: Date,
  newEnd: Date,
  existingAppointments: { startTime: Date; endTime: Date }[]
): boolean {
  return existingAppointments.some((apt) => {
    // Check if new appointment overlaps with existing one
    return newStart < apt.endTime && newEnd > apt.startTime
  })
}

/**
 * Generate time slots for a given day
 * Returns array of available time slots
 */
export function generateTimeSlots(
  startHour: string, // "09:00"
  endHour: string, // "17:00"
  duration: number, // minutes
  buffer: number = 0 // minutes between slots
): Date[] {
  const slots: Date[] = []
  const today = new Date()

  // Parse start and end times
  const [startH, startM] = startHour.split(':').map(Number)
  const [endH, endM] = endHour.split(':').map(Number)

  let current = new Date(today)
  current.setHours(startH, startM, 0, 0)

  const end = new Date(today)
  end.setHours(endH, endM, 0, 0)

  // Generate slots
  while (current < end) {
    slots.push(new Date(current))
    // Add duration + buffer for next slot
    current = new Date(current.getTime() + (duration + buffer) * 60000)
  }

  return slots
}
