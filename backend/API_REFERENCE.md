# API Quick Reference

Base URL: `http://localhost:3000/v1`

## Authentication (Public)

| Method | Endpoint         | Description          |
| ------ | ---------------- | -------------------- |
| POST   | `/auth/register` | Register new user    |
| POST   | `/auth/login`    | Login user           |
| POST   | `/auth/refresh`  | Refresh access token |
| POST   | `/auth/logout`   | Logout user          |

## Profile (Protected)

| Method | Endpoint                | Description      |
| ------ | ----------------------- | ---------------- |
| GET    | `/auth/me`              | Get current user |
| PATCH  | `/auth/me`              | Update profile   |
| POST   | `/auth/change-password` | Change password  |

## Teams (Protected)

| Method | Endpoint                             | Description      |
| ------ | ------------------------------------ | ---------------- |
| POST   | `/teams`                             | Create team      |
| GET    | `/teams`                             | List my teams    |
| GET    | `/teams/{teamId}`                    | Get team details |
| PATCH  | `/teams/{teamId}`                    | Update team      |
| DELETE | `/teams/{teamId}`                    | Delete team      |
| POST   | `/teams/{teamId}/members`            | Add member       |
| GET    | `/teams/{teamId}/members`            | List members     |
| PATCH  | `/teams/{teamId}/members/{memberId}` | Update member    |
| DELETE | `/teams/{teamId}/members/{memberId}` | Remove member    |
| GET    | `/teams/{teamId}/settings`           | Get settings     |
| PATCH  | `/teams/{teamId}/settings`           | Update settings  |

## Sessions (Protected)

| Method | Endpoint                     | Description        |
| ------ | ---------------------------- | ------------------ |
| POST   | `/sessions/start`            | Start tracking     |
| POST   | `/sessions/{sessionId}/stop` | Stop tracking      |
| GET    | `/sessions/active`           | Get active session |
| GET    | `/sessions`                  | List sessions      |

## Screenshots (Protected)

| Method | Endpoint                              | Description        |
| ------ | ------------------------------------- | ------------------ |
| POST   | `/screenshots/capture`                | Capture screenshot |
| GET    | `/screenshots/{screenshotId}`         | Get screenshot     |
| GET    | `/sessions/{sessionId}/screenshots`   | List screenshots   |
| PATCH  | `/screenshots/{screenshotId}/privacy` | Update privacy     |

## Activity (Protected)

| Method | Endpoint                         | Description           |
| ------ | -------------------------------- | --------------------- |
| POST   | `/activity/record`               | Record activity event |
| GET    | `/sessions/{sessionId}/activity` | Get activity summary  |

## Sync (Protected)

| Method | Endpoint        | Description       |
| ------ | --------------- | ----------------- |
| POST   | `/sync/offline` | Sync offline data |
| GET    | `/sync/status`  | Get sync status   |

## Timesheets (Protected)

| Method | Endpoint                      | Description      |
| ------ | ----------------------------- | ---------------- |
| GET    | `/timesheets/{userId}`        | Get timesheet    |
| GET    | `/timesheets/{userId}/export` | Export timesheet |

## Reports (Protected)

| Method | Endpoint                       | Description             |
| ------ | ------------------------------ | ----------------------- |
| GET    | `/reports/productivity`        | Get productivity report |
| GET    | `/reports/productivity/export` | Export report           |
| GET    | `/reports/team-activity`       | Get team activity       |

## Authentication Header

All protected endpoints require:

```
Authorization: Bearer {token}
```

## Common Query Parameters

| Parameter   | Type     | Description                    |
| ----------- | -------- | ------------------------------ |
| `limit`     | number   | Results per page (default: 50) |
| `offset`    | number   | Pagination offset (default: 0) |
| `startDate` | ISO 8601 | Filter by start date           |
| `endDate`   | ISO 8601 | Filter by end date             |
| `format`    | string   | Export format (csv, json, pdf) |
| `userId`    | UUID     | Filter by user                 |
| `teamId`    | UUID     | Filter by team                 |

## Common Request Headers

```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer {token}"
}
```

## Response Format

### Success (200-201)

```json
{
  "userId": "uuid",
  "email": "user@example.com",
  ...
}
```

### Error (400-500)

```json
{
  "error": {
    "code": "400",
    "message": "Error description",
    "timestamp": "2024-01-01T12:00:00Z"
  }
}
```

## Status Codes

| Code | Meaning      |
| ---- | ------------ |
| 200  | OK           |
| 201  | Created      |
| 400  | Bad Request  |
| 401  | Unauthorized |
| 403  | Forbidden    |
| 404  | Not Found    |
| 409  | Conflict     |
| 429  | Rate Limited |
| 500  | Server Error |

## Example: Complete Auth Flow

### 1. Register

```bash
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "firstName": "John",
    "lastName": "Doe",
    "timezone": "America/New_York"
  }'
```

Response:

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "email": "user@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "token": "eyJhbGc...",
  "refreshToken": "eyJhbGc...",
  "expiresIn": 604800
}
```

### 2. Use Token

```bash
curl -X GET http://localhost:3000/v1/auth/me \
  -H "Authorization: Bearer eyJhbGc..."
```

### 3. Refresh Token

```bash
curl -X POST http://localhost:3000/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken": "eyJhbGc..."}'
```

## Example: Create Team & Add Member

### 1. Create Team

```bash
curl -X POST http://localhost:3000/v1/teams \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Engineering Team",
    "description": "Backend developers"
  }'
```

### 2. Add Member

```bash
curl -X POST http://localhost:3000/v1/teams/{teamId}/members \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "developer@example.com",
    "role": "manager"
  }'
```

## Example: Time Tracking

### 1. Start Session

```bash
curl -X POST http://localhost:3000/v1/sessions/start \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "teamId": "{teamId}",
    "deviceId": "laptop-123",
    "timezone": "America/New_York"
  }'
```

### 2. Record Activity

```bash
curl -X POST http://localhost:3000/v1/activity/record \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "{sessionId}",
    "timestamp": "2024-01-01T12:00:00Z",
    "eventType": "keypress",
    "activityScore": 85
  }'
```

### 3. Capture Screenshot

```bash
curl -X POST http://localhost:3000/v1/screenshots/capture \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "{sessionId}",
    "imageData": "base64_encoded_image_data",
    "timestamp": "2024-01-01T12:00:00Z",
    "blurEnabled": true
  }'
```

### 4. Stop Session

```bash
curl -X POST http://localhost:3000/v1/sessions/{sessionId}/stop \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "endTime": "2024-01-01T13:00:00Z"
  }'
```

## Example: Generate Reports

### Get Productivity Report

```bash
curl -X GET "http://localhost:3000/v1/reports/productivity?startDate=2024-01-01&endDate=2024-01-31" \
  -H "Authorization: Bearer {token}"
```

### Export Timesheet as CSV

```bash
curl -X GET "http://localhost:3000/v1/timesheets/{userId}/export?format=csv&startDate=2024-01-01&endDate=2024-01-31" \
  -H "Authorization: Bearer {token}" \
  -o timesheet.csv
```

### Get Team Activity Overview

```bash
curl -X GET "http://localhost:3000/v1/reports/team-activity?date=2024-01-01" \
  -H "Authorization: Bearer {token}"
```

## Roles & Permissions

| Role         | Can                                               |
| ------------ | ------------------------------------------------- |
| **owner**    | All team operations, add/remove members, settings |
| **manager**  | View reports, manage team members, settings       |
| **member**   | Track time, view own data, access reports         |
| **employee** | Track time, view own data                         |
| **admin**    | System-wide access                                |

## Rate Limits

- 1000 requests per hour per user
- Headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

## Tips

- Always include `Authorization` header for protected routes
- Use UUIDs for all IDs
- Timestamps are ISO 8601 format
- Export formats support: CSV, JSON, PDF
- Activity scores are 0-100
- Role values: owner, manager, member, employee, admin
