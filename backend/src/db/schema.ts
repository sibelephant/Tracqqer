import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  decimal,
  json,
  primaryKey,
  foreignKey,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Users table
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).unique().notNull(),
    password: varchar("password", { length: 255 }).notNull(),
    firstName: varchar("first_name", { length: 255 }).notNull(),
    lastName: varchar("last_name", { length: 255 }).notNull(),
    timezone: varchar("timezone", { length: 50 }).default("UTC"),
    role: varchar("role", { length: 50 }).default("employee"), // employee, manager, admin
    preferences: json("preferences").$type<{
      screenshotEnabled?: boolean;
      blurByDefault?: boolean;
      notificationsEnabled?: boolean;
    }>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    emailIdx: index("users_email_idx").on(table.email),
  }),
);

// Teams table
export const teams = pgTable(
  "teams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    icon: varchar("icon", { length: 1000 }),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    createdByFk: foreignKey({
      columns: [table.createdBy],
      foreignColumns: [users.id],
    }),
  }),
);

// Team Members table
export const teamMembers = pgTable(
  "team_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id").notNull(),
    userId: uuid("user_id").notNull(),
    role: varchar("role", { length: 50 }).default("member"), // member, manager, owner
    joinedAt: timestamp("joined_at").defaultNow().notNull(),
    status: varchar("status", { length: 50 }).default("active"), // invited, active
  },
  (table) => ({
    teamIdFk: foreignKey({
      columns: [table.teamId],
      foreignColumns: [teams.id],
    }),
    userIdFk: foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
    }),
    teamUserIdx: index("team_members_team_user_idx").on(
      table.teamId,
      table.userId,
    ),
  }),
);

// Team Settings table
export const teamSettings = pgTable(
  "team_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id").notNull().unique(),
    screenshotPolicy: json("screenshot_policy").$type<{
      enabled?: boolean;
      interval?: number;
      blurByDefault?: boolean;
    }>(),
    trackingPolicy: json("tracking_policy").$type<{
      minIdleTime?: number;
      autoStartTracking?: boolean;
    }>(),
    privacy: json("privacy").$type<{
      allowMemberViewScreenshots?: boolean;
      allowManagerViewActivityDetails?: boolean;
    }>(),
    reportingFormats: json("reporting_formats").$type<string[]>(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    teamIdFk: foreignKey({
      columns: [table.teamId],
      foreignColumns: [teams.id],
    }),
  }),
);

// Sessions table
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    teamId: uuid("team_id").notNull(),
    deviceId: varchar("device_id", { length: 255 }).notNull(),
    startTime: timestamp("start_time").notNull(),
    endTime: timestamp("end_time"),
    timezone: varchar("timezone", { length: 50 }).notNull(),
    status: varchar("status", { length: 50 }).default("active"), // active, completed, paused
    activityLevel: integer("activity_level").default(0), // 0-100
    offlineMode: boolean("offline_mode").default(false),
    metadata: json("metadata").$type<{
      projectId?: string;
      taskId?: string;
    }>(),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    userIdFk: foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
    }),
    teamIdFk: foreignKey({
      columns: [table.teamId],
      foreignColumns: [teams.id],
    }),
    userIdIdx: index("sessions_user_id_idx").on(table.userId),
    teamIdIdx: index("sessions_team_id_idx").on(table.teamId),
  }),
);

// Activity Events table
export const activityEvents = pgTable(
  "activity_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id").notNull(),
    timestamp: timestamp("timestamp").notNull(),
    eventType: varchar("event_type", { length: 50 }).notNull(), // keypress, mouse_move, mouse_click, window_change, idle
    activityScore: integer("activity_score").default(0), // 0-100
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    sessionIdFk: foreignKey({
      columns: [table.sessionId],
      foreignColumns: [sessions.id],
    }),
    sessionIdIdx: index("activity_events_session_id_idx").on(table.sessionId),
  }),
);

// Screenshots table
export const screenshots = pgTable(
  "screenshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id").notNull(),
    timestamp: timestamp("timestamp").notNull(),
    imageUrl: varchar("image_url", { length: 1000 }).notNull(),
    imageSize: integer("image_size"), // in bytes
    blurred: boolean("blurred").default(false),
    blurType: varchar("blur_type", { length: 50 }), // gaussian, pixelate, redact
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    sessionIdFk: foreignKey({
      columns: [table.sessionId],
      foreignColumns: [sessions.id],
    }),
    sessionIdIdx: index("screenshots_session_id_idx").on(table.sessionId),
  }),
);

// Offline Sync Queue table
export const offlineSyncQueue = pgTable(
  "offline_sync_queue",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    clientId: varchar("client_id", { length: 255 }).notNull(),
    data: json("data").$type<Record<string, unknown>>().notNull(),
    status: varchar("status", { length: 50 }).default("pending"), // pending, synced, failed
    lastAttempt: timestamp("last_attempt"),
    attemptCount: integer("attempt_count").default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    userIdFk: foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
    }),
    userIdIdx: index("offline_sync_queue_user_id_idx").on(table.userId),
  }),
);

// Refresh Tokens table
export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    token: varchar("token", { length: 500 }).unique().notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userIdFk: foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
    }),
    userIdIdx: index("refresh_tokens_user_id_idx").on(table.userId),
  }),
);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  teams: many(teamMembers),
  sessionsCreated: many(sessions),
}));

export const teamsRelations = relations(teams, ({ many, one }) => ({
  members: many(teamMembers),
  settings: many(teamSettings),
  sessions: many(sessions),
  createdByUser: one(users, {
    fields: [teams.createdBy],
    references: [users.id],
  }),
}));

export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  team: one(teams, {
    fields: [teamMembers.teamId],
    references: [teams.id],
  }),
  user: one(users, {
    fields: [teamMembers.userId],
    references: [users.id],
  }),
}));

export const sessionsRelations = relations(sessions, ({ many, one }) => ({
  activities: many(activityEvents),
  screenshots: many(screenshots),
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
  team: one(teams, {
    fields: [sessions.teamId],
    references: [teams.id],
  }),
}));

export const activityEventsRelations = relations(activityEvents, ({ one }) => ({
  session: one(sessions, {
    fields: [activityEvents.sessionId],
    references: [sessions.id],
  }),
}));

export const screenshotsRelations = relations(screenshots, ({ one }) => ({
  session: one(sessions, {
    fields: [screenshots.sessionId],
    references: [sessions.id],
  }),
}));
