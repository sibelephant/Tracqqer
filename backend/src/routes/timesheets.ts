import { Router, Request, Response } from "express";
import { db } from "../db/index.js";
import { sessions } from "../db/schema.js";
import { eq, and, gte, lte } from "drizzle-orm";
import { canAccessUserTimeData } from "../utils/authorization.js";

const router = Router();

// Get Timesheet
router.get("/:userId", async (req: Request, res: Response) => {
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

    const { userId } = req.params;
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date();
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date();
    const format = (req.query.format as string) || "summary";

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

    const userSessions = await db.query.sessions.findMany({
      where: and(
        eq(sessions.userId, userId),
        gte(sessions.startTime, startDate),
        lte(sessions.startTime, endDate),
      ),
      with:
        format === "detailed"
          ? {
              activities: true,
              screenshots: true,
            }
          : undefined,
    });

    const groupedByDate = userSessions.reduce(
      (acc, session) => {
        const date = session.startTime.toISOString().split("T")[0];
        if (!acc[date]) {
          acc[date] = [];
        }
        acc[date].push(session);
        return acc;
      },
      {} as Record<string, typeof userSessions>,
    );

    const totalSeconds = userSessions.reduce((sum, s) => {
      if (s.endTime) {
        return (
          sum + Math.floor((s.endTime.getTime() - s.startTime.getTime()) / 1000)
        );
      }
      return sum;
    }, 0);

    const sessionBreakdown = Object.entries(groupedByDate).map(
      ([date, daySessions]) => {
        const dailySeconds = daySessions.reduce((sum, s) => {
          if (s.endTime) {
            return (
              sum +
              Math.floor((s.endTime.getTime() - s.startTime.getTime()) / 1000)
            );
          }
          return sum;
        }, 0);

        return {
          date,
          sessions: daySessions.map((s) => ({
            sessionId: s.id,
            startTime: s.startTime,
            endTime: s.endTime,
            duration: s.endTime
              ? Math.floor((s.endTime.getTime() - s.startTime.getTime()) / 1000)
              : 0,
            activityLevel: s.activityLevel,
            screenshotCount:
              format === "detailed" ? (s as any).screenshots?.length || 0 : 0,
          })),
          dailyTotal: dailySeconds,
        };
      },
    );

    res.json({
      userId,
      period: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      totalHours: Math.round(totalSeconds / 3600),
      sessions: sessionBreakdown,
    });
  } catch (error) {
    console.error("Get timesheet error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

// Export Timesheet
router.get("/:userId/export", async (req: Request, res: Response) => {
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

    const { userId } = req.params;
    const format = (req.query.format as string) || "csv";
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date();
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date();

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

    const userSessions = await db.query.sessions.findMany({
      where: and(
        eq(sessions.userId, userId),
        gte(sessions.startTime, startDate),
        lte(sessions.startTime, endDate),
      ),
    });

    if (format === "csv") {
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="timesheet-${userId}.csv"`,
      );

      const csv = [
        "Date,Start Time,End Time,Duration (hours),Activity Level",
        ...userSessions.map((s) => {
          const duration = s.endTime
            ? (
                (s.endTime.getTime() - s.startTime.getTime()) /
                1000 /
                3600
              ).toFixed(2)
            : "0";
          return `${s.startTime.toISOString().split("T")[0]},${s.startTime.toISOString()},${s.endTime?.toISOString() || ""},${duration},${s.activityLevel}`;
        }),
      ].join("\n");

      res.send(csv);
    } else if (format === "json") {
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="timesheet-${userId}.json"`,
      );

      const data = {
        userId,
        period: { startDate, endDate },
        sessions: userSessions.map((s) => ({
          sessionId: s.id,
          startTime: s.startTime,
          endTime: s.endTime,
          duration: s.endTime
            ? Math.floor((s.endTime.getTime() - s.startTime.getTime()) / 1000)
            : 0,
          activityLevel: s.activityLevel,
        })),
      };

      res.json(data);
    } else {
      res.status(400).json({
        error: {
          code: "400",
          message: "Unsupported format",
          timestamp: new Date().toISOString(),
        },
      });
    }
  } catch (error) {
    console.error("Export timesheet error:", error);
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
