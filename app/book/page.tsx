/**
 * Booking Page
 *
 * This page handles the appointment booking flow:
 * 1. Auto-select leader based on appointment type (or let user choose)
 * 2. Show calendar and available time slots
 * 3. Collect member information
 * 4. Confirm booking
 */

'use client'

import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useSearchParams, useRouter } from 'next/navigation'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loading } from '@/components/ui/loading'
import { formatAppointmentDate } from '@/lib/utils'

export default function BookingPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const appointmentTypeId = searchParams.get('type')

  // State management for the booking flow
  const [selectedLeaderId, setSelectedLeaderId] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null)
  const [memberInfo, setMemberInfo] = useState({
    name: '',
    email: '',
    phone: '',
    notes: '',
  })
  const [step, setStep] = useState<'leader' | 'time' | 'info' | 'confirm'>('leader')

  // Fetch appointment type details
  const { data: appointmentTypes } = useQuery({
    queryKey: ['appointmentTypes'],
    queryFn: async () => {
      const response = await fetch('/api/appointment-types')
      if (!response.ok) throw new Error('Failed to fetch')
      return response.json()
    },
  })

  const appointmentType = appointmentTypes?.find((t: any) => t.id === appointmentTypeId)
  const availableLeaders = appointmentType?.leaderAppointmentTypes?.map((lat: any) => lat.leader) || []

  // Auto-select leader if only one is available
  if (availableLeaders.length === 1 && !selectedLeaderId && step === 'leader') {
    setSelectedLeaderId(availableLeaders[0].id)
    setStep('time')
  }

  // Fetch available time slots for selected leader and date
  const { data: availability, isLoading: loadingAvailability } = useQuery({
    queryKey: ['availability', selectedLeaderId, selectedDate],
    queryFn: async () => {
      const response = await fetch(
        `/api/availability?leaderId=${selectedLeaderId}&date=${selectedDate}`
      )
      if (!response.ok) throw new Error('Failed to fetch availability')
      return response.json()
    },
    enabled: !!selectedLeaderId && !!selectedDate,
  })

  // Mutation for booking appointment
  const bookingMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to book appointment')
      }
      return response.json()
    },
    onSuccess: () => {
      router.push('/book/success')
    },
  })

  // Handle booking submission
  const handleBooking = () => {
    if (!selectedLeaderId || !selectedTimeSlot || !memberInfo.name) {
      alert('Please fill in all required fields')
      return
    }

    bookingMutation.mutate({
      leaderId: selectedLeaderId,
      appointmentTypeId,
      startTime: selectedTimeSlot,
      memberName: memberInfo.name,
      memberEmail: memberInfo.email || null,
      memberPhone: memberInfo.phone || null,
      notes: memberInfo.notes || null,
    })
  }

  // Generate next 14 days for date selection
  const getNext14Days = () => {
    const days = []
    for (let i = 0; i < 14; i++) {
      const date = new Date()
      date.setDate(date.getDate() + i)
      days.push(date)
    }
    return days
  }

  if (!appointmentTypeId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            No appointment type selected
          </h2>
          <Button onClick={() => router.push('/')}>Go Back</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <button
            onClick={() => router.push('/')}
            className="text-blue-600 hover:text-blue-700 mb-2 flex items-center"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to appointment types
          </button>
          <h1 className="text-3xl font-bold text-gray-900">
            Book {appointmentType?.name}
          </h1>
          <p className="mt-2 text-gray-600">{appointmentType?.description}</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {['leader', 'time', 'info', 'confirm'].map((s, idx) => (
              <div key={s} className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    ['leader', 'time', 'info', 'confirm'].indexOf(step) >= idx
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-300 text-gray-600'
                  }`}
                >
                  {idx + 1}
                </div>
                {idx < 3 && <div className="w-16 h-1 bg-gray-300 mx-2" />}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2 text-sm text-gray-600">
            <span>Leader</span>
            <span>Time</span>
            <span>Info</span>
            <span>Confirm</span>
          </div>
        </div>

        {/* Step 1: Select Leader */}
        {step === 'leader' && (
          <Card>
            <CardHeader>
              <CardTitle>Select a Leader</CardTitle>
              <CardDescription>Choose who you'd like to meet with</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {availableLeaders.map((leader: any) => (
                  <button
                    key={leader.id}
                    onClick={() => {
                      setSelectedLeaderId(leader.id)
                      setStep('time')
                    }}
                    className="w-full p-4 border-2 border-gray-200 rounded-lg hover:border-blue-600 hover:bg-blue-50 text-left transition-colors"
                  >
                    <div className="font-semibold text-gray-900">{leader.name}</div>
                    <div className="text-sm text-gray-600">{leader.calling}</div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Select Date & Time */}
        {step === 'time' && (
          <Card>
            <CardHeader>
              <CardTitle>Select Date & Time</CardTitle>
              <CardDescription>Choose your preferred appointment time</CardDescription>
            </CardHeader>
            <CardContent>
              {/* Date Selection */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Date
                </label>
                <div className="grid grid-cols-7 gap-2">
                  {getNext14Days().map((date) => {
                    const dateStr = date.toISOString().split('T')[0]
                    return (
                      <button
                        key={dateStr}
                        onClick={() => setSelectedDate(dateStr)}
                        className={`p-2 text-center rounded-lg border-2 ${
                          selectedDate === dateStr
                            ? 'border-blue-600 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="text-xs text-gray-600">
                          {date.toLocaleDateString('en-US', { weekday: 'short' })}
                        </div>
                        <div className="font-semibold">{date.getDate()}</div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Time Slot Selection */}
              {selectedDate && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Time
                  </label>
                  {loadingAvailability && <Loading />}
                  {availability && (
                    <div className="grid grid-cols-4 gap-2">
                      {availability.availableSlots?.map((slot: string) => {
                        const slotDate = new Date(slot)
                        const timeStr = slotDate.toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                          hour12: true,
                        })
                        return (
                          <button
                            key={slot}
                            onClick={() => {
                              setSelectedTimeSlot(slot)
                              setStep('info')
                            }}
                            className="p-3 text-center rounded-lg border-2 border-gray-200 hover:border-blue-600 hover:bg-blue-50"
                          >
                            {timeStr}
                          </button>
                        )
                      })}
                    </div>
                  )}
                  {availability && availability.availableSlots?.length === 0 && (
                    <p className="text-gray-600">No available slots for this date</p>
                  )}
                </div>
              )}

              <Button onClick={() => setStep('leader')} variant="outline" className="mt-4">
                Back
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Member Info */}
        {step === 'info' && (
          <Card>
            <CardHeader>
              <CardTitle>Your Information</CardTitle>
              <CardDescription>We'll use this to confirm your appointment</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Name *
                  </label>
                  <Input
                    value={memberInfo.name}
                    onChange={(e) => setMemberInfo({ ...memberInfo, name: e.target.value })}
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email (optional)
                  </label>
                  <Input
                    type="email"
                    value={memberInfo.email}
                    onChange={(e) => setMemberInfo({ ...memberInfo, email: e.target.value })}
                    placeholder="john@example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone (optional - for SMS reminders)
                  </label>
                  <Input
                    type="tel"
                    value={memberInfo.phone}
                    onChange={(e) => setMemberInfo({ ...memberInfo, phone: e.target.value })}
                    placeholder="801-555-1234"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes (optional)
                  </label>
                  <textarea
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    rows={3}
                    value={memberInfo.notes}
                    onChange={(e) => setMemberInfo({ ...memberInfo, notes: e.target.value })}
                    placeholder="Anything you'd like the leader to know"
                  />
                </div>
              </div>
              <div className="flex gap-2 mt-6">
                <Button onClick={() => setStep('time')} variant="outline">
                  Back
                </Button>
                <Button onClick={() => setStep('confirm')} disabled={!memberInfo.name}>
                  Continue
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: Confirm */}
        {step === 'confirm' && (
          <Card>
            <CardHeader>
              <CardTitle>Confirm Appointment</CardTitle>
              <CardDescription>Please review your appointment details</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-gray-600">Appointment Type</div>
                  <div className="font-semibold">{appointmentType?.name}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Leader</div>
                  <div className="font-semibold">
                    {availableLeaders.find((l: any) => l.id === selectedLeaderId)?.name}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Date & Time</div>
                  <div className="font-semibold">
                    {selectedTimeSlot && formatAppointmentDate(new Date(selectedTimeSlot))}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Your Name</div>
                  <div className="font-semibold">{memberInfo.name}</div>
                </div>
                {memberInfo.email && (
                  <div>
                    <div className="text-sm text-gray-600">Email</div>
                    <div className="font-semibold">{memberInfo.email}</div>
                  </div>
                )}
                {memberInfo.phone && (
                  <div>
                    <div className="text-sm text-gray-600">Phone</div>
                    <div className="font-semibold">{memberInfo.phone}</div>
                  </div>
                )}
              </div>
              <div className="flex gap-2 mt-6">
                <Button onClick={() => setStep('info')} variant="outline">
                  Back
                </Button>
                <Button
                  onClick={handleBooking}
                  disabled={bookingMutation.isPending}
                >
                  {bookingMutation.isPending ? 'Booking...' : 'Confirm Booking'}
                </Button>
              </div>
              {bookingMutation.isError && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-800 text-sm">
                    {bookingMutation.error?.message || 'Failed to book appointment'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}
