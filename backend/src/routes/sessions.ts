import { Router, Request, Response } from "express";
import { db } from "../db/index.js";
import { sessions } from "../db/schema.js";
import { eq, and, gte, lte } from "drizzle-orm";
import {
  canAccessTeam,
  canAccessUserTimeData,
} from "../utils/authorization.js";

const router = Router();

interface StartSessionBody {
  teamId: string;
  deviceId: string;
  timezone: string;
  metadata?: {
    projectId?: string;
    taskId?: string;
  };
}

// Start Tracking Session
router.post(
  "/start",
  async (req: Request<{}, {}, StartSessionBody>, res: Response) => {
    try {
      if (!req.user) {
        res.status(401).json({
          error: {
            code: "401",
            message: "Unauthorized",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const { teamId, deviceId, timezone, metadata } = req.body;

      if (!teamId || !deviceId || !timezone) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Missing required fields",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      if (!(await canAccessTeam(teamId, req.user))) {
        res.status(403).json({
          error: {
            code: "403",
            message: "Forbidden",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const [newSession] = await db
        .insert(sessions)
        .values({
          userId: req.user.userId,
          teamId,
          deviceId,
          startTime: new Date(),
          timezone,
          status: "active",
          metadata,
        })
        .returning();

      res.status(201).json({
        sessionId: newSession.id,
        userId: newSession.userId,
        startTime: newSession.startTime,
        status: newSession.status,
        offlineMode: newSession.offlineMode,
      });
    } catch (error) {
      console.error("Start session error:", error);
      res.status(500).json({
        error: {
          code: "500",
          message: "Internal server error",
          timestamp: new Date().toISOString(),
        },
      });
    }
  },
);

interface StopSessionBody {
  endTime: string;
  notes?: string;
}

// Stop Tracking Session
router.post(
  "/:sessionId/stop",
  async (
    req: Request<{ sessionId: string }, {}, StopSessionBody>,
    res: Response,
  ) => {
    try {
      if (!req.user) {
        res.status(401).json({
          error: {
            code: "401",
            message: "Unauthorized",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const { sessionId } = req.params;
      const { endTime, notes } = req.body;

      const session = await db.query.sessions.findFirst({
        where: eq(sessions.id, sessionId),
      });

      if (!session) {
        res.status(404).json({
          error: {
            code: "404",
            message: "Session not found",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      if (session.userId !== req.user.userId) {
        res.status(403).json({
          error: {
            code: "403",
            message: "Forbidden",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const end = new Date(endTime);
      const duration = Math.floor(
        (end.getTime() - session.startTime.getTime()) / 1000,
      );

      const [updatedSession] = await db
        .update(sessions)
        .set({
          endTime: end,
          status: "completed",
          notes: notes || undefined,
          updatedAt: new Date(),
        })
        .where(eq(sessions.id, sessionId))
        .returning();

      res.json({
        sessionId: updatedSession.id,
        userId: updatedSession.userId,
        startTime: updatedSession.startTime,
        endTime: updatedSession.endTime,
        duration,
        status: updatedSession.status,
        activityLevel: updatedSession.activityLevel,
      });
    } catch (error) {
      console.error("Stop session error:", error);
      res.status(500).json({
        error: {
          code: "500",
          message: "Internal server error",
          timestamp: new Date().toISOString(),
        },
      });
    }
  },
);

// Get Active Session
router.get("/active", async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({
        error: {
          code: "401",
          message: "Unauthorized",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const activeSession = await db.query.sessions.findFirst({
      where: and(
        eq(sessions.userId, req.user.userId),
        eq(sessions.status, "active"),
      ),
    });

    if (!activeSession) {
      res.status(404).json({
        error: {
          code: "404",
          message: "No active session",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    res.json({
      sessionId: activeSession.id,
      userId: activeSession.userId,
      startTime: activeSession.startTime,
      status: activeSession.status,
      activityLevel: activeSession.activityLevel,
      offlineMode: activeSession.offlineMode,
    });
  } catch (error) {
    console.error("Get active session error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

// List Sessions
router.get("/", async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({
        error: {
          code: "401",
          message: "Unauthorized",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const userId = (req.query.userId as string) || req.user.userId;

    if (!(await canAccessUserTimeData(userId, req.user))) {
      res.status(403).json({
        error: {
          code: "403",
          message: "Forbidden",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : undefined;
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : undefined;
    const limit = parseInt((req.query.limit as string) || "50");
    const offset = parseInt((req.query.offset as string) || "0");

    let whereCondition: any = eq(sessions.userId, userId);

    if (startDate && endDate) {
      whereCondition = and(
        eq(sessions.userId, userId),
        gte(sessions.startTime, startDate),
        lte(sessions.startTime, endDate),
      );
    }

    const userSessions = await db.query.sessions.findMany({
      where: whereCondition,
      limit,
      offset,
      orderBy: (sessions) => sessions.startTime,
    });

    const result = userSessions.map((s) => ({
      sessionId: s.id,
      userId: s.userId,
      startTime: s.startTime,
      endTime: s.endTime,
      duration: s.endTime
        ? Math.floor((s.endTime.getTime() - s.startTime.getTime()) / 1000)
        : 0,
      status: s.status,
      activityLevel: s.activityLevel,
    }));

    res.json({
      sessions: result,
      total: userSessions.length,
      limit,
      offset,
    });
  } catch (error) {
    console.error("List sessions error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

export default router;
