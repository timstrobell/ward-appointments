/**
 * Landing Page
 *
 * This is the public-facing homepage where members can:
 * 1. See available appointment types
 * 2. Select which type of appointment they need
 * 3. Proceed to booking
 */

'use client' // Client component for interactivity

import { useQuery } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Loading } from '@/components/ui/loading'

// Type definition for appointment types from API
interface AppointmentType {
  id: string
  name: string
  description: string | null
  duration: number
  color: string
  leaderAppointmentTypes: Array<{
    leader: {
      id: string
      name: string
      calling: string
    }
  }>
}

export default function HomePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const preselectedType = searchParams.get('type') // For deep linking

  // Fetch appointment types using React Query
  // React Query handles loading states, caching, and refetching
  const { data: appointmentTypes, isLoading, error } = useQuery<AppointmentType[]>({
    queryKey: ['appointmentTypes'], // Unique key for this query
    queryFn: async () => {
      const response = await fetch('/api/appointment-types')
      if (!response.ok) {
        throw new Error('Failed to fetch appointment types')
      }
      return response.json()
    },
  })

  // Handle appointment type selection
  const handleSelectType = (typeId: string) => {
    // Navigate to booking page with selected type
    router.push(`/book?type=${typeId}`)
  }

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <h1 className="text-3xl font-bold text-gray-900">
            {process.env.NEXT_PUBLIC_WARD_NAME || 'Ward'} Appointments
          </h1>
          <p className="mt-2 text-gray-600">
            Schedule an appointment with your ward leaders
          </p>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">
            Select Appointment Type
          </h2>
          <p className="text-gray-600">
            Choose the type of appointment you'd like to schedule
          </p>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex justify-center py-12">
            <Loading size="lg" />
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">
              Failed to load appointment types. Please try again later.
            </p>
          </div>
        )}

        {/* Appointment Types Grid */}
        {appointmentTypes && appointmentTypes.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {appointmentTypes.map((type) => (
              <Card
                key={type.id}
                className="hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => handleSelectType(type.id)}
              >
                {/* Color indicator bar */}
                <div
                  className="h-2 rounded-t-lg"
                  style={{ backgroundColor: type.color }}
                />

                <CardHeader>
                  <CardTitle>{type.name}</CardTitle>
                  <CardDescription>
                    {type.description || 'Schedule this appointment type'}
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  <div className="space-y-2 text-sm text-gray-600">
                    <div className="flex items-center">
                      <svg
                        className="w-4 h-4 mr-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span>{type.duration} minutes</span>
                    </div>

                    <div className="flex items-center">
                      <svg
                        className="w-4 h-4 mr-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        />
                      </svg>
                      <span>
                        {type.leaderAppointmentTypes.length} leader(s) available
                      </span>
                    </div>
                  </div>

                  <Button className="w-full mt-4" variant="default">
                    Schedule Appointment
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* No Appointment Types */}
        {appointmentTypes && appointmentTypes.length === 0 && (
          <div className="text-center py-12">
            <svg
              className="mx-auto h-12 w-12 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <h3 className="mt-2 text-lg font-medium text-gray-900">
              No appointment types available
            </h3>
            <p className="mt-1 text-gray-500">
              Please check back later or contact your ward clerk.
            </p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-gray-500 text-sm">
            {process.env.NEXT_PUBLIC_WARD_NAME || 'Ward'} Appointment Scheduler
          </p>
        </div>
      </footer>
    </div>
  )
}
