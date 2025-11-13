/**
 * Members API Route
 *
 * POST /api/members/import - Import member data from CSV
 * GET /api/members - Get all members
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { calculateAge } from '@/lib/utils'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

/**
 * POST handler - Import members from CSV data
 * This route requires authentication (leader only)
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
    const { members } = body // Array of member objects

    if (!Array.isArray(members)) {
      return NextResponse.json(
        { error: 'Invalid data format' },
        { status: 400 }
      )
    }

    // Process each member
    const results = {
      created: 0,
      updated: 0,
      errors: [] as string[],
    }

    for (const memberData of members) {
      try {
        const { name, email, phone, birthdate } = memberData

        // Validate required fields
        if (!name) {
          results.errors.push(`Missing name for member`)
          continue
        }

        // Calculate age from birthdate if provided
        let age = null
        let birthdateObj = null
        if (birthdate) {
          birthdateObj = new Date(birthdate)
          age = calculateAge(birthdateObj)
        }

        // Check if member already exists (by phone or email)
        let existingMember = null
        if (phone || email) {
          existingMember = await prisma.member.findFirst({
            where: {
              OR: [
                phone ? { phone } : {},
                email ? { email } : {},
              ],
            },
          })
        }

        if (existingMember) {
          // Update existing member
          await prisma.member.update({
            where: { id: existingMember.id },
            data: {
              name,
              email: email || existingMember.email,
              phone: phone || existingMember.phone,
              birthdate: birthdateObj || existingMember.birthdate,
              age: age || existingMember.age,
            },
          })
          results.updated++
        } else {
          // Create new member
          await prisma.member.create({
            data: {
              name,
              email,
              phone,
              birthdate: birthdateObj,
              age,
            },
          })
          results.created++
        }
      } catch (error) {
        console.error('Error processing member:', error)
        results.errors.push(`Error processing member: ${memberData.name}`)
      }
    }

    return NextResponse.json({
      success: true,
      ...results,
    })
  } catch (error) {
    console.error('Error importing members:', error)
    return NextResponse.json(
      { error: 'Failed to import members' },
      { status: 500 }
    )
  }
}

/**
 * GET handler - Get all members (for admin dashboard)
 */
export async function GET(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search')

    // Build query
    const where: any = {}
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ]
    }

    // Fetch members
    const members = await prisma.member.findMany({
      where,
      include: {
        appointments: {
          orderBy: {
            startTime: 'desc',
          },
          take: 5, // Include last 5 appointments
        },
        reminders: {
          orderBy: {
            sentAt: 'desc',
          },
          take: 5, // Include last 5 reminders
        },
      },
      orderBy: {
        name: 'asc',
      },
    })

    return NextResponse.json(members)
  } catch (error) {
    console.error('Error fetching members:', error)
    return NextResponse.json(
      { error: 'Failed to fetch members' },
      { status: 500 }
    )
  }
}
