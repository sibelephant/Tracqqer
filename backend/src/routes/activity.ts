import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { db } from "../db/index.js";
import { activityEvents, sessions } from "../db/schema.js";
import { eq, desc, sql } from "drizzle-orm";
import { getAuthorizedSession } from "../utils/authorization.js";

const router = Router();

// Throttle configuration for activity events
const recordActivityLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // Limit each IP or user to 60 requests per minute (1/sec approx)
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.user?.userId || req.ip || "unknown";
  },
  message: {
    error: {
      code: "429",
      message: "Too many activity events recorded, please try again later.",
      timestamp: new Date().toISOString(),
    },
  },
});

interface RecordActivityBody {
  sessionId: string;
  timestamp: string;
  eventType: string;
  activityScore: number;
}

// Record Activity Event
router.post(
  "/record",
  recordActivityLimiter,
  async (req: Request<{}, {}, RecordActivityBody>, res: Response) => {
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

      const { sessionId, timestamp, eventType, activityScore } = req.body;

      if (!sessionId || !timestamp || !eventType) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Missing required fields",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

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

      const [newEvent] = await db
        .insert(activityEvents)
        .values({
          sessionId,
          timestamp: new Date(timestamp),
          eventType,
          activityScore: Math.min(100, Math.max(0, activityScore || 0)),
        })
        .returning();

      res.status(201).json({
        eventId: newEvent.id,
        sessionId: newEvent.sessionId,
        timestamp: newEvent.timestamp,
        eventType: newEvent.eventType,
        activityScore: newEvent.activityScore,
      });
    } catch (error) {
      console.error("Record activity error:", error);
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

// Get Session Activity Summary
router.get("/:sessionId/activity", async (req: Request, res: Response) => {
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
    const authorizedSession = await getAuthorizedSession(sessionId, req.user);

    if (!authorizedSession.session) {
      res.status(404).json({
        error: {
          code: "404",
          message: "Session not found",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    if (!authorizedSession.authorized) {
      res.status(403).json({
        error: {
          code: "403",
          message: "Forbidden",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const events = await db.query.activityEvents.findMany({
      where: eq(activityEvents.sessionId, sessionId),
    });

    if (!events.length) {
      res.json({
        sessionId,
        totalEvents: 0,
        averageActivityLevel: 0,
        peakActivityTime: null,
        idleTime: 0,
        activeTime: 0,
        activityBreakdown: {
          highActivity: 0,
          mediumActivity: 0,
          lowActivity: 0,
        },
      });
      return;
    }

    const totalEvents = events.length;
    const averageActivityLevel = Math.round(
      events.reduce((sum, e) => sum + (e.activityScore || 0), 0) / totalEvents,
    );

    const peakEvent = events.reduce((max, e) =>
      e.activityScore! > max.activityScore! ? e : max,
    );

    const highActivity = events.filter((e) => e.activityScore! >= 67).length;
    const mediumActivity = events.filter(
      (e) => e.activityScore! >= 34 && e.activityScore! < 67,
    ).length;
    const lowActivity = events.filter((e) => e.activityScore! < 34).length;

    res.json({
      sessionId,
      totalEvents,
      averageActivityLevel,
      peakActivityTime: peakEvent.timestamp,
      idleTime: lowActivity * 10, // Estimate
      activeTime: (highActivity + mediumActivity) * 10, // Estimate
      activityBreakdown: {
        highActivity: Math.round((highActivity / totalEvents) * 100),
        mediumActivity: Math.round((mediumActivity / totalEvents) * 100),
        lowActivity: Math.round((lowActivity / totalEvents) * 100),
      },
    });
  } catch (error) {
    console.error("Get activity summary error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

// List paginated activity events
router.get("/:sessionId/events", async (req: Request, res: Response) => {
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
    const limit = parseInt((req.query.limit as string) || "50", 10);
    const offset = parseInt((req.query.offset as string) || "0", 10);
    const authorizedSession = await getAuthorizedSession(sessionId, req.user);

    if (!authorizedSession.session) {
      res.status(404).json({
        error: {
          code: "404",
          message: "Session not found",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    if (!authorizedSession.authorized) {
      res.status(403).json({
        error: {
          code: "403",
          message: "Forbidden",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const [events, [{ count }]] = await Promise.all([
      db.query.activityEvents.findMany({
        where: eq(activityEvents.sessionId, sessionId),
        limit,
        offset,
        orderBy: [desc(activityEvents.timestamp)],
      }),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityEvents)
        .where(eq(activityEvents.sessionId, sessionId)),
    ]);

    res.json({
      events,
      total: Number(count) || 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error("List activity events error:", error);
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
