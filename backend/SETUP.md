# Backend Setup Guide

## Quick Start

### 1. Install Dependencies

```bash
cd backend
npm install
```

This will install:

- **express** - Web framework
- **drizzle-orm** - ORM
- **pg** - PostgreSQL driver
- **jsonwebtoken** - JWT authentication
- **bcryptjs** - Password hashing
- **dotenv** - Environment variables

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your PostgreSQL credentials:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/traqq
PORT=3000
JWT_SECRET=your_super_secret_jwt_key_change_this
JWT_EXPIRES_IN=7d
REFRESH_TOKEN_SECRET=your_super_secret_refresh_key_change_this
REFRESH_TOKEN_EXPIRES_IN=30d
NODE_ENV=development
```

### 3. Create Database

```bash
createdb traqq
```

Or using PostgreSQL directly:

```bash
psql -U postgres -c "CREATE DATABASE traqq;"
```

### 4. Run Migrations

Generate migration files:

```bash
npx drizzle-kit generate:pg
```

This creates a `drizzle` folder with migration SQL files.

### 5. Start Development Server

```bash
npm run dev
```

You should see:

```
✓ Database connection successful
✓ Server running on port 3000
✓ API base URL: http://localhost:3000/v1
```

## Project Structure Explained

### `/src/db/` - Database Layer

- **schema.ts** - Drizzle ORM table definitions for all entities
- **index.ts** - Database connection pool and helper functions

### `/src/middleware/` - Middleware

- **auth.ts** - JWT verification and error handling middleware

### `/src/routes/` - API Routes

Each file implements routes for a specific domain:

- **auth.ts** - User registration, login, profile management
- **teams.ts** - Team CRUD, member management, settings
- **sessions.ts** - Time tracking session management
- **screenshots.ts** - Screenshot capture and privacy controls
- **activity.ts** - Activity event recording and summaries
- **sync.ts** - Offline sync management
- **timesheets.ts** - Timesheet generation and export
- **reports.ts** - Productivity reports and analytics

### `/src/utils/` - Utilities

- **auth.ts** - JWT generation/verification, password hashing utilities

### Root Files

- **tsconfig.json** - TypeScript configuration
- **drizzle.config.ts** - Drizzle migration configuration
- **package.json** - Dependencies and scripts

## API Usage Examples

### 1. Register User

```bash
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

Response includes `token` and `refreshToken`.

### 2. Login

```bash
curl -X POST http://localhost:3000/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

### 3. Create Team

```bash
curl -X POST http://localhost:3000/v1/teams \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Team",
    "description": "Team description"
  }'
```

### 4. Start Tracking Session

```bash
curl -X POST http://localhost:3000/v1/sessions/start \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "teamId": "team-uuid",
    "deviceId": "device-123",
    "timezone": "America/New_York"
  }'
```

### 5. Get Productivity Report

```bash
curl "http://localhost:3000/v1/reports/productivity?startDate=2024-01-01&endDate=2024-01-31" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Authentication Flow

1. **Register** → Get initial token
2. **Login** → Get token + refreshToken
3. **Use token** in `Authorization: Bearer {token}` header for protected endpoints
4. **Token expires** → Use refreshToken to get new token
5. **Logout** → Invalidate session (optional tracking)

## Database Tables

### users

- User accounts with email/password
- Profile info (name, timezone, role)
- User preferences

### teams

- Team workspaces
- Team metadata and icon
- Created by user reference

### teamMembers

- Links users to teams with roles
- Roles: owner, manager, member
- Status: invited, active

### teamSettings

- Team-level policies
- Screenshot and tracking settings
- Privacy rules per team

### sessions

- Time tracking records
- Start/end times
- Activity level tracking
- Offline mode flag

### activityEvents

- Detailed activity tracking
- Event types: keypress, mouse, idle, etc.
- Activity scores (0-100)

### screenshots

- Screenshot metadata
- Blur status and type
- Storage URL and size

### offlineSyncQueue

- Pending offline sync operations
- Retry tracking

### refreshTokens

- Valid refresh token tracking
- Expiration management

## Development Tips

### View Database

```bash
psql traqq
\dt  # List all tables
\d sessions  # Describe table
```

### Database Queries

```bash
# Connect to database
psql traqq

# Useful queries
SELECT COUNT(*) FROM users;
SELECT * FROM sessions WHERE created_at > NOW() - INTERVAL '1 day';
```

### Debug Mode

Enable detailed logging by checking console output. The server logs:

- Database connection status
- Route hits
- Errors with stack traces

### Generate New Migrations

After modifying schema.ts:

```bash
npx drizzle-kit generate:pg
npx drizzle-kit migrate
```

## Troubleshooting

### Database Connection Failed

- Check DATABASE_URL in .env
- Verify PostgreSQL is running: `psql -U postgres`
- Check credentials and database exists: `psql -l`

### Port Already in Use

- Change PORT in .env
- Or kill existing process: `lsof -i :3000`

### JWT Errors

- Ensure token is in format: `Bearer {token}`
- Check JWT_SECRET matches between .env and token generation
- Token may have expired - use refresh endpoint

### Type Errors in TypeScript

- Run `npm install` to ensure all @types packages are installed
- Run `npm run build` to check compilation

## Production Deployment

### Before Deploying

1. **Security**
   - Change JWT_SECRET and REFRESH_TOKEN_SECRET
   - Use strong DATABASE_URL with credentials
   - Set NODE_ENV=production

2. **Database**
   - Use managed PostgreSQL service (AWS RDS, Heroku, etc.)
   - Enable backups and encryption
   - Run migrations in production

3. **Build**

   ```bash
   npm run build
   npm start
   ```

4. **Environment**
   - Use environment variable manager (AWS Secrets, etc.)
   - Never commit .env file
   - Use HTTPS only

## Next Steps

- Implement file upload for screenshots
- Add email verification for accounts
- Implement rate limiting
- Add request validation with schema
- Set up logging and monitoring
- Add unit and integration tests
