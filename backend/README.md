# Traqq Backend API

A privacy-first time tracking backend built with Express, TypeScript, and PostgreSQL using Drizzle ORM.

## Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 12+

### Installation

1. **Install dependencies:**

```bash
npm install
```

2. **Set up environment variables:**

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/traqq
PORT=3000
JWT_SECRET=your_jwt_secret_key
REFRESH_TOKEN_SECRET=your_refresh_token_secret
```

### Database Setup

1. **Create the database:**

```bash
createdb traqq
```

2. **Generate and run migrations:**

```bash
npx drizzle-kit generate:pg
npx drizzle-kit migrate
```

## Development

**Start the development server:**

```bash
npm run dev
```

The server will run on `http://localhost:3000`

## Building

**Build for production:**

```bash
npm run build
```

**Start production server:**

```bash
npm start
```

## API Endpoints

Base URL: `http://localhost:3000/v1`

### Authentication (Public)

- `POST /auth/register` - Register new user
- `POST /auth/login` - Login user
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - Logout user

### Auth (Protected)

- `GET /auth/me` - Get current user profile
- `PATCH /auth/me` - Update user profile
- `POST /auth/change-password` - Change password

### Teams (Protected)

- `POST /teams` - Create team
- `GET /teams` - List user's teams
- `GET /teams/{teamId}` - Get team details
- `PATCH /teams/{teamId}` - Update team
- `DELETE /teams/{teamId}` - Delete team
- `POST /teams/{teamId}/members` - Add team member
- `GET /teams/{teamId}/members` - List team members
- `PATCH /teams/{teamId}/members/{memberId}` - Update member role
- `DELETE /teams/{teamId}/members/{memberId}` - Remove member
- `GET /teams/{teamId}/settings` - Get team settings
- `PATCH /teams/{teamId}/settings` - Update team settings

### Time Tracking (Protected)

- `POST /sessions/start` - Start tracking session
- `POST /sessions/{sessionId}/stop` - Stop tracking session
- `GET /sessions/active` - Get active session
- `GET /sessions` - List sessions

### Screenshots (Protected)

- `POST /screenshots/capture` - Capture screenshot
- `GET /screenshots/{screenshotId}` - Get screenshot
- `GET /sessions/{sessionId}/screenshots` - List session screenshots
- `PATCH /screenshots/{screenshotId}/privacy` - Update privacy settings

### Activity (Protected)

- `POST /activity/record` - Record activity event
- `GET /sessions/{sessionId}/activity` - Get activity summary

### Sync (Protected)

- `POST /sync/offline` - Sync offline data
- `GET /sync/status` - Get sync status

### Timesheets (Protected)

- `GET /timesheets/{userId}` - Get timesheet
- `GET /timesheets/{userId}/export` - Export timesheet

### Reports (Protected)

- `GET /reports/productivity` - Get productivity report
- `GET /reports/productivity/export` - Export report
- `GET /reports/team-activity` - Get team activity overview

## Project Structure

```
src/
├── index.ts              # Main server file
├── db/
│   ├── schema.ts         # Drizzle ORM schema definitions
│   └── index.ts          # Database connection
├── middleware/
│   └── auth.ts           # Authentication middleware
├── routes/
│   ├── auth.ts           # Authentication routes
│   ├── teams.ts          # Team management routes
│   ├── sessions.ts       # Time tracking routes
│   ├── screenshots.ts    # Screenshot routes
│   ├── activity.ts       # Activity monitoring routes
│   ├── sync.ts           # Offline sync routes
│   ├── timesheets.ts     # Timesheet routes
│   └── reports.ts        # Reporting routes
└── utils/
    └── auth.ts           # JWT and password utilities
```

## Database Schema

- **users** - User accounts
- **teams** - Team workspaces
- **teamMembers** - Team membership with roles
- **teamSettings** - Team-level configuration
- **sessions** - Time tracking sessions
- **activityEvents** - User activity tracking
- **screenshots** - Session screenshots
- **offlineSyncQueue** - Offline data sync queue
- **refreshTokens** - JWT refresh tokens

## Features

✅ User authentication with JWT
✅ Team management with role-based access
✅ Time tracking sessions
✅ Activity monitoring
✅ Screenshot capture with privacy controls
✅ Offline sync capabilities
✅ Timesheet generation
✅ Productivity reports
✅ PostgreSQL with Drizzle ORM
✅ TypeScript for type safety
✅ Comprehensive error handling

## License

ISC
