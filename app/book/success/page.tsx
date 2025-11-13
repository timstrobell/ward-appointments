/**
 * Success Page
 *
 * Shown after successfully booking an appointment
 */

'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

export default function SuccessPage() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          {/* Success Icon */}
          <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
            <svg
              className="w-8 h-8 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <CardTitle className="text-2xl">Appointment Confirmed!</CardTitle>
          <CardDescription className="text-base mt-2">
            Your appointment has been successfully scheduled. You will receive a confirmation
            {' '}via SMS if you provided a phone number.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-900">
              <strong>What's next?</strong>
              <br />
              • Check your phone for a confirmation text message
              <br />
              • The leader will receive a calendar invite
              <br />
              • You'll receive a reminder before your appointment
            </p>
          </div>
          <Button onClick={() => router.push('/')} className="w-full">
            Schedule Another Appointment
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
