/**
 * Admin Dashboard
 *
 * This page is for ward leaders to:
 * - View upcoming appointments
 * - Manage member data
 * - Send automated reminders
 * - Import members from CSV
 *
 * Requires authentication
 */

'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loading } from '@/components/ui/loading'
import { formatAppointmentDate } from '@/lib/utils'

export default function AdminDashboard() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'appointments' | 'members' | 'reminders'>('appointments')
  const [importData, setImportData] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  // Redirect if not authenticated
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading size="lg" />
      </div>
    )
  }

  if (status === 'unauthenticated') {
    router.push('/auth/signin')
    return null
  }

  // Fetch appointments
  const { data: appointments, isLoading: loadingAppointments } = useQuery({
    queryKey: ['appointments', session?.user?.leaderId],
    queryFn: async () => {
      const response = await fetch(`/api/appointments?leaderId=${session?.user?.leaderId}`)
      if (!response.ok) throw new Error('Failed to fetch')
      return response.json()
    },
    enabled: !!session?.user?.leaderId,
  })

  // Fetch members
  const { data: members, isLoading: loadingMembers } = useQuery({
    queryKey: ['members', searchQuery],
    queryFn: async () => {
      const url = searchQuery
        ? `/api/members?search=${encodeURIComponent(searchQuery)}`
        : '/api/members'
      const response = await fetch(url)
      if (!response.ok) throw new Error('Failed to fetch')
      return response.json()
    },
  })

  // Fetch appointment types for reminders
  const { data: appointmentTypes } = useQuery({
    queryKey: ['appointmentTypes'],
    queryFn: async () => {
      const response = await fetch('/api/appointment-types')
      if (!response.ok) throw new Error('Failed to fetch')
      return response.json()
    },
  })

  // Import members mutation
  const importMutation = useMutation({
    mutationFn: async (data: string) => {
      // Parse CSV data
      const lines = data.trim().split('\n')
      const headers = lines[0].split(',').map((h) => h.trim())
      const members = lines.slice(1).map((line) => {
        const values = line.split(',').map((v) => v.trim())
        return {
          name: values[headers.indexOf('name')] || values[headers.indexOf('Name')],
          email: values[headers.indexOf('email')] || values[headers.indexOf('Email')],
          phone: values[headers.indexOf('phone')] || values[headers.indexOf('Phone')],
          birthdate: values[headers.indexOf('birthdate')] || values[headers.indexOf('Birthdate')],
        }
      })

      const response = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ members }),
      })

      if (!response.ok) throw new Error('Failed to import')
      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] })
      setImportData('')
      alert('Members imported successfully!')
    },
  })

  // Send reminders mutation
  const reminderMutation = useMutation({
    mutationFn: async (appointmentTypeId: string) => {
      const response = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appointmentTypeId }),
      })

      if (!response.ok) throw new Error('Failed to send reminders')
      return response.json()
    },
    onSuccess: (data) => {
      alert(`Sent ${data.sent} reminders successfully!`)
    },
  })

  const upcomingAppointments = appointments?.filter(
    (apt: any) => new Date(apt.startTime) > new Date() && apt.status === 'scheduled'
  ) || []

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
              <p className="mt-2 text-gray-600">
                Welcome back, {session?.user?.name || 'Leader'}
                {session?.user?.calling && ` (${session.user.calling})`}
              </p>
            </div>
            <Button onClick={() => router.push('/')} variant="outline">
              View Public Site
            </Button>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            {[
              { id: 'appointments', label: 'Appointments' },
              { id: 'members', label: 'Members' },
              { id: 'reminders', label: 'Reminders' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Appointments Tab */}
        {activeTab === 'appointments' && (
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Upcoming Appointments</CardTitle>
                <CardDescription>View and manage your scheduled appointments</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingAppointments && <Loading />}
                {upcomingAppointments.length === 0 && !loadingAppointments && (
                  <p className="text-gray-600">No upcoming appointments</p>
                )}
                <div className="space-y-4">
                  {upcomingAppointments.map((apt: any) => (
                    <div
                      key={apt.id}
                      className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-gray-900">
                            {apt.appointmentType.name}
                          </div>
                          <div className="text-sm text-gray-600 mt-1">
                            {formatAppointmentDate(new Date(apt.startTime))}
                          </div>
                          <div className="text-sm text-gray-600">
                            Member: {apt.member?.name || 'No member info'}
                          </div>
                          {apt.member?.phone && (
                            <div className="text-sm text-gray-600">
                              Phone: {apt.member.phone}
                            </div>
                          )}
                          {apt.notes && (
                            <div className="text-sm text-gray-600 mt-2">
                              Notes: {apt.notes}
                            </div>
                          )}
                        </div>
                        <div className="text-sm">
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                            style={{ backgroundColor: apt.appointmentType.color + '20', color: apt.appointmentType.color }}
                          >
                            {apt.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Members Tab */}
        {activeTab === 'members' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Import Members</CardTitle>
                <CardDescription>
                  Import member data from CSV. Format: name, email, phone, birthdate
                </CardDescription>
              </CardHeader>
              <CardContent>
                <textarea
                  className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
                  rows={6}
                  value={importData}
                  onChange={(e) => setImportData(e.target.value)}
                  placeholder="name,email,phone,birthdate&#10;John Doe,john@example.com,801-555-1234,1990-01-15&#10;Jane Smith,jane@example.com,801-555-5678,1985-03-20"
                />
                <Button
                  onClick={() => importMutation.mutate(importData)}
                  disabled={!importData || importMutation.isPending}
                  className="mt-4"
                >
                  {importMutation.isPending ? 'Importing...' : 'Import Members'}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Member Directory</CardTitle>
                <CardDescription>Search and view ward members</CardDescription>
              </CardHeader>
              <CardContent>
                <Input
                  placeholder="Search members..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="mb-4"
                />
                {loadingMembers && <Loading />}
                <div className="space-y-3">
                  {members?.map((member: any) => (
                    <div key={member.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="font-semibold text-gray-900">{member.name}</div>
                      {member.email && (
                        <div className="text-sm text-gray-600">Email: {member.email}</div>
                      )}
                      {member.phone && (
                        <div className="text-sm text-gray-600">Phone: {member.phone}</div>
                      )}
                      {member.age && (
                        <div className="text-sm text-gray-600">Age: {member.age}</div>
                      )}
                      {member.appointments?.length > 0 && (
                        <div className="text-sm text-gray-600 mt-2">
                          Last appointment:{' '}
                          {new Date(member.appointments[0].startTime).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Reminders Tab */}
        {activeTab === 'reminders' && (
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Send Automated Reminders</CardTitle>
                <CardDescription>
                  Send SMS reminders to members who need to schedule appointments
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {appointmentTypes?.filter((t: any) => t.autoRemindEnabled).map((type: any) => (
                    <div
                      key={type.id}
                      className="border border-gray-200 rounded-lg p-4 flex justify-between items-center"
                    >
                      <div>
                        <div className="font-semibold text-gray-900">{type.name}</div>
                        <div className="text-sm text-gray-600">
                          Remind {type.autoRemindDays} days before due
                        </div>
                        {type.autoRemindMessage && (
                          <div className="text-sm text-gray-600 mt-1 italic">
                            "{type.autoRemindMessage}"
                          </div>
                        )}
                      </div>
                      <Button
                        onClick={() => reminderMutation.mutate(type.id)}
                        disabled={reminderMutation.isPending}
                      >
                        Send Reminders
                      </Button>
                    </div>
                  ))}
                  {appointmentTypes?.filter((t: any) => t.autoRemindEnabled).length === 0 && (
                    <p className="text-gray-600">
                      No appointment types have auto-reminders enabled
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
