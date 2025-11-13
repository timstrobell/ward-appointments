# LDS Ward Appointment Scheduler

A full-stack web application for LDS ward members to schedule appointments with their local leaders. Built with Next.js, TypeScript, PostgreSQL, and integrates with Google Calendar and Twilio SMS.

## Features

✅ **Public Appointment Scheduling**
- Members can view available appointment types
- No authentication required for members
- Easy-to-use booking flow with real-time availability

✅ **Leader Admin Dashboard**
- Secure Google OAuth authentication
- View and manage upcoming appointments
- Member data management

✅ **Google Calendar Integration**
- Automatic sync with leader calendars
- Real-time availability checking
- Automatic event creation

✅ **SMS Notifications via Twilio**
- Automated appointment reminders
- Proactive outreach to members
- Confirmation messages

✅ **Member Data Management**
- CSV import for member data
- Track member birthdate, age, email, phone
- Automated reminder logic based on member metadata

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, Prisma ORM
- **Database**: PostgreSQL
- **Authentication**: NextAuth.js with Google OAuth
- **Integrations**: Google Calendar API, Twilio SMS
- **State Management**: TanStack Query (React Query)

## Prerequisites

Before you begin, ensure you have:

- Node.js 18+ installed
- PostgreSQL database (local or hosted)
- Google Cloud account (for OAuth and Calendar API)
- Twilio account (for SMS functionality)

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
git clone <your-repo-url>
cd ward-appointments
npm install
```

### 2. Database Setup

Create a PostgreSQL database for the application.

```bash
# Using psql or your preferred PostgreSQL client
createdb ward_appointments
```

### 3. Environment Variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your actual values:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/ward_appointments"

# NextAuth (generate with: openssl rand -base64 32)
NEXTAUTH_SECRET="your-secret-key-here"
NEXTAUTH_URL="http://localhost:3000"

# Google OAuth & Calendar
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# Twilio SMS
TWILIO_ACCOUNT_SID="your-twilio-account-sid"
TWILIO_AUTH_TOKEN="your-twilio-auth-token"
TWILIO_PHONE_NUMBER="+1234567890"

# App Settings
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_WARD_NAME="Your Ward Name"
```

### 4. Google Cloud Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable the following APIs:
   - Google Calendar API
   - Google+ API (for OAuth)
4. Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client ID"
5. Configure OAuth consent screen
6. Add authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
7. Copy Client ID and Client Secret to `.env`

### 5. Twilio Setup

1. Sign up at [Twilio](https://www.twilio.com/)
2. Get a Twilio phone number
3. Copy Account SID, Auth Token, and Phone Number to `.env`
4. **Cost**: ~$0.01 per SMS. For 40 messages/day, that's ~$12/month.

### 6. Database Migration

Run Prisma migrations to create database tables:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

### 7. Seed Initial Data

You'll need to manually add leaders and appointment types to the database.

**Example: Add a Leader**

```bash
npx prisma studio
```

This opens a GUI where you can add leaders directly. Or use SQL:

```sql
INSERT INTO "Leader" (id, name, email, calling, "isActive", "createdAt", "updatedAt")
VALUES (
  gen_random_uuid()::text,
  'John Smith',
  'john.smith@gmail.com',
  'Bishop',
  true,
  NOW(),
  NOW()
);
```

**Example: Add Appointment Types**

```sql
INSERT INTO "AppointmentType" (id, name, description, duration, color, "isActive", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'Bishop Interview', 'Meet with the Bishop', 30, '#3B82F6', true, NOW(), NOW()),
  (gen_random_uuid()::text, 'Temple Recommend', 'Temple recommend interview', 20, '#10B981', true, NOW(), NOW());
```

**Link Leaders to Appointment Types**

```sql
INSERT INTO "LeaderAppointmentType" (id, "leaderId", "appointmentTypeId", "createdAt")
SELECT
  gen_random_uuid()::text,
  l.id,
  at.id,
  NOW()
FROM "Leader" l
CROSS JOIN "AppointmentType" at
WHERE l.email = 'john.smith@gmail.com'
  AND at.name = 'Bishop Interview';
```

### 8. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### For Ward Members (Public)

1. Visit the homepage
2. Select an appointment type
3. Choose a leader (or auto-assigned)
4. Pick a date and time
5. Enter your information
6. Confirm booking
7. Receive SMS confirmation (if phone provided)

### For Leaders (Admin)

1. Visit `/admin` or click "Sign In" on homepage
2. Sign in with Google account (must be registered in database)
3. View upcoming appointments
4. Import member data from CSV
5. Send automated reminders

## CSV Import Format

To import members, use this CSV format:

```csv
name,email,phone,birthdate
John Doe,john@example.com,801-555-1234,1990-01-15
Jane Smith,jane@example.com,801-555-5678,1985-03-20
```

Then paste into the "Import Members" section in the admin dashboard.

## Google Calendar Integration

### How It Works

1. Leaders sign in with Google OAuth
2. App requests Calendar API permissions
3. App stores OAuth refresh token
4. When members book appointments:
   - App checks leader's Google Calendar for conflicts
   - Creates event on leader's calendar
   - Sends invitation to member (if email provided)

### Configuring Leader Calendar

Each leader needs to:
1. Sign in to the admin dashboard
2. Authorize Google Calendar access
3. The system will automatically use their primary calendar

You can also manually set a specific calendar ID in the database:

```sql
UPDATE "Leader"
SET "googleCalendarId" = 'primary'
WHERE email = 'leader@example.com';
```

## SMS Reminders

### Automated Reminders

To enable automated reminders for an appointment type:

```sql
UPDATE "AppointmentType"
SET
  "autoRemindEnabled" = true,
  "autoRemindDays" = 30,
  "autoRemindMessage" = 'Hi {name}, this is a reminder to schedule your {appointmentType}. Please visit {url} to book a time. Thank you!'
WHERE name = 'Bishop Interview';
```

Then in the admin dashboard, click "Send Reminders" for that appointment type.

### How Reminders Work

1. System finds members who haven't had an appointment in X days
2. Checks if they've received a reminder in the last 7 days
3. Sends SMS to members who need reminders
4. Logs all reminders in the database

### Setting Up a Cron Job

For production, set up a cron job to send reminders automatically:

```bash
# Run daily at 9 AM
0 9 * * * curl -X POST http://localhost:3000/api/reminders \
  -H "Content-Type: application/json" \
  -d '{"appointmentTypeId": "your-appointment-type-id"}'
```

Or use a service like [cron-job.org](https://cron-job.org/) or Vercel Cron.

## Deployment

### Deploy to Vercel

1. Push code to GitHub
2. Connect to Vercel
3. Set environment variables in Vercel dashboard
4. Deploy!

**Important**: Update these env vars for production:
- `NEXTAUTH_URL` → Your production URL
- `NEXT_PUBLIC_APP_URL` → Your production URL
- Add production redirect URI to Google OAuth settings

### Database Hosting

Consider these options:
- [Neon](https://neon.tech/) - Free PostgreSQL
- [Supabase](https://supabase.com/) - Free tier available
- [Railway](https://railway.app/) - Easy PostgreSQL hosting

## Architecture

### Database Schema

```
Leader (ward leaders)
├── appointments (one-to-many)
└── leaderAppointmentTypes (many-to-many with AppointmentType)

Member (ward members)
├── appointments (one-to-many)
└── reminders (one-to-many)

AppointmentType (types of appointments)
├── appointments (one-to-many)
└── leaderAppointmentTypes (many-to-many with Leader)

Appointment (scheduled appointments)
├── leader (many-to-one)
├── member (many-to-one)
└── appointmentType (many-to-one)

Reminder (SMS reminders sent)
└── member (many-to-one)
```

### API Routes

- `GET /api/appointment-types` - List all active appointment types
- `GET /api/availability?leaderId=xxx&date=yyyy-mm-dd` - Get available time slots
- `POST /api/appointments` - Book an appointment
- `GET /api/appointments?leaderId=xxx` - Get appointments (auth required)
- `POST /api/members` - Import members (auth required)
- `GET /api/members?search=xxx` - Search members (auth required)
- `POST /api/reminders` - Send automated reminders (auth required)

## Code Structure

```
/app
  /page.tsx                 - Public landing page
  /book/page.tsx            - Booking flow
  /admin/page.tsx           - Leader dashboard
  /api                      - API routes
  /auth                     - Auth pages

/components/ui              - Reusable UI components

/lib
  /prisma.ts               - Database client
  /auth.ts                 - NextAuth config
  /google-calendar.ts      - Google Calendar helpers
  /twilio.ts               - Twilio SMS helpers
  /utils.ts                - Utility functions

/prisma
  /schema.prisma           - Database schema
```

## Troubleshooting

### "Database connection failed"
- Check your `DATABASE_URL` is correct
- Ensure PostgreSQL is running
- Run `npx prisma migrate dev`

### "Google sign-in not working"
- Verify `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
- Check redirect URI matches in Google Console
- Ensure leader email is in the database

### "SMS not sending"
- Verify Twilio credentials
- Check phone number format (+1xxxxxxxxxx)
- Verify Twilio account has funds

### "Calendar events not creating"
- Leader needs to sign in at least once
- Check Google Calendar API is enabled
- Verify leader has `googleRefreshToken` in database

## Security Notes

- ✅ Leaders must be pre-registered in database
- ✅ Only authenticated leaders can access admin dashboard
- ✅ Member data is not publicly accessible
- ✅ SMS only sent to members in database
- ✅ OAuth tokens securely stored and refreshed
- ✅ Environment variables for all secrets

## Future Enhancements

- [ ] Email notifications (in addition to SMS)
- [ ] Recurring appointments
- [ ] Appointment cancellation/rescheduling
- [ ] Leader availability settings UI
- [ ] Multi-language support
- [ ] Calendar export for members

## Support

For issues or questions:
1. Check this README
2. Review the code comments (extensive!)
3. Check database schema in `prisma/schema.prisma`

## License

This project is for use by LDS wards. Feel free to modify for your needs.

---

Built with ❤️ for LDS ward communities
