import { and, eq, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { sessions, teamMembers } from "../db/schema.js";
import type { TokenPayload } from "./auth.js";

const TEAM_MANAGER_ROLES = ["owner", "manager"];

export function isGlobalAdmin(user: TokenPayload): boolean {
  return user.role === "admin";
}

export async function isTeamMember(
  teamId: string,
  userId: string,
): Promise<boolean> {
  const membership = await db.query.teamMembers.findFirst({
    where: and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)),
  });

  return Boolean(membership);
}

export async function canManageTeam(
  teamId: string,
  user: TokenPayload,
): Promise<boolean> {
  if (isGlobalAdmin(user)) {
    return true;
  }

  const membership = await db.query.teamMembers.findFirst({
    where: and(
      eq(teamMembers.teamId, teamId),
      eq(teamMembers.userId, user.userId),
      inArray(teamMembers.role, TEAM_MANAGER_ROLES),
    ),
  });

  return Boolean(membership);
}

export async function canAccessTeam(
  teamId: string,
  user: TokenPayload,
): Promise<boolean> {
  return isGlobalAdmin(user) || isTeamMember(teamId, user.userId);
}

export async function canAccessUserTimeData(
  targetUserId: string,
  user: TokenPayload,
): Promise<boolean> {
  if (targetUserId === user.userId || isGlobalAdmin(user)) {
    return true;
  }

  const targetMemberships = await db.query.teamMembers.findMany({
    where: eq(teamMembers.userId, targetUserId),
  });

  const targetTeamIds = targetMemberships.map(
    (membership) => membership.teamId,
  );
  if (!targetTeamIds.length) {
    return false;
  }

  const managerMembership = await db.query.teamMembers.findFirst({
    where: and(
      eq(teamMembers.userId, user.userId),
      inArray(teamMembers.teamId, targetTeamIds),
      inArray(teamMembers.role, TEAM_MANAGER_ROLES),
    ),
  });

  return Boolean(managerMembership);
}

export async function getAccessibleUserIds(
  user: TokenPayload,
): Promise<string[]> {
  if (isGlobalAdmin(user)) {
    const memberships = await db.query.teamMembers.findMany();
    return Array.from(
      new Set([
        user.userId,
        ...memberships.map((membership) => membership.userId),
      ]),
    );
  }

  const managerMemberships = await db.query.teamMembers.findMany({
    where: and(
      eq(teamMembers.userId, user.userId),
      inArray(teamMembers.role, TEAM_MANAGER_ROLES),
    ),
  });

  const managedTeamIds = managerMemberships.map(
    (membership) => membership.teamId,
  );
  if (!managedTeamIds.length) {
    return [user.userId];
  }

  const accessibleMemberships = await db.query.teamMembers.findMany({
    where: inArray(teamMembers.teamId, managedTeamIds),
  });

  return Array.from(
    new Set([
      user.userId,
      ...accessibleMemberships.map((membership) => membership.userId),
    ]),
  );
}

export async function getAuthorizedSession(
  sessionId: string,
  user: TokenPayload,
) {
  const session = await db.query.sessions.findFirst({
    where: eq(sessions.id, sessionId),
  });

  if (!session) {
    return { session: null, authorized: false };
  }

  if (session.userId === user.userId || isGlobalAdmin(user)) {
    return { session, authorized: true };
  }

  return {
    session,
    authorized: await canManageTeam(session.teamId, user),
  };
}
