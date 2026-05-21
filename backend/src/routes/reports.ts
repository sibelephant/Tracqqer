import { Router, Request, Response } from "express";
import { db } from "../db/index.js";
import { sessions } from "../db/schema.js";
import { eq, and, gte, lte, inArray } from "drizzle-orm";
import {
  canAccessUserTimeData,
  getAccessibleUserIds,
  isGlobalAdmin,
} from "../utils/authorization.js";

const router = Router();

// Get Productivity Report
router.get("/productivity", async (req: Request, res: Response) => {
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

    const userId = (req.query.userId as string) || undefined;
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date();
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date();
    const groupBy = (req.query.groupBy as string) || "day";

    let whereCondition: any = and(
      gte(sessions.startTime, startDate),
      lte(sessions.startTime, endDate),
    );

    if (userId) {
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

      whereCondition = and(whereCondition, eq(sessions.userId, userId));
    } else if (!isGlobalAdmin(req.user)) {
      whereCondition = and(
        whereCondition,
        inArray(sessions.userId, await getAccessibleUserIds(req.user)),
      );
    }

    const sessionData = await db.query.sessions.findMany({
      where: whereCondition,
      with: {
        user: true,
        screenshots: true,
      },
    });

    const groupedByUser = sessionData.reduce(
      (acc, s) => {
        if (!acc[s.userId]) {
          acc[s.userId] = {
            user: s.user,
            sessions: [],
            screenshots: [],
          };
        }
        acc[s.userId].sessions.push(s);
        acc[s.userId].screenshots.push(...(s.screenshots || []));
        return acc;
      },
      {} as Record<
        string,
        {
          user: any;
          sessions: typeof sessionData;
          screenshots: any[];
        }
      >,
    );

    const users = Object.values(groupedByUser).map((u) => {
      const totalSeconds = u.sessions.reduce((sum, s) => {
        if (s.endTime) {
          return (
            sum +
            Math.floor((s.endTime.getTime() - s.startTime.getTime()) / 1000)
          );
        }
        return sum;
      }, 0);

      const avgActivityLevel =
        u.sessions.length > 0
          ? Math.round(
              u.sessions.reduce((sum, s) => sum + (s.activityLevel || 0), 0) /
                u.sessions.length,
            )
          : 0;

      return {
        userId: u.user.id,
        userName: `${u.user.firstName} ${u.user.lastName}`,
        totalHours: Math.round(totalSeconds / 3600),
        averageActivityLevel: avgActivityLevel,
        sessionsCount: u.sessions.length,
        screenshotsCount: u.screenshots.length,
        dailyBreakdown: u.sessions.map((s) => ({
          date: s.startTime.toISOString().split("T")[0],
          hours: s.endTime
            ? Math.round(
                (s.endTime.getTime() - s.startTime.getTime()) / 1000 / 3600,
              )
            : 0,
          activityLevel: s.activityLevel,
        })),
      };
    });

    res.json({
      reportId: `report-${Date.now()}`,
      period: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      users,
    });
  } catch (error) {
    console.error("Get productivity report error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

// Export Report
router.get("/productivity/export", async (req: Request, res: Response) => {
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

    const format = (req.query.format as string) || "csv";
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date();
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date();
    const accessibleUserIds = isGlobalAdmin(req.user)
      ? undefined
      : await getAccessibleUserIds(req.user);

    const sessionData = await db.query.sessions.findMany({
      where: accessibleUserIds
        ? and(
            gte(sessions.startTime, startDate),
            lte(sessions.startTime, endDate),
            inArray(sessions.userId, accessibleUserIds),
          )
        : and(
            gte(sessions.startTime, startDate),
            lte(sessions.startTime, endDate),
          ),
      with: {
        user: true,
      },
    });

    if (format === "csv") {
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="productivity-report.csv"`,
      );

      const csv = [
        "User,Date,Hours Tracked,Activity Level",
        ...sessionData.map((s) => {
          const hours = s.endTime
            ? (
                (s.endTime.getTime() - s.startTime.getTime()) /
                1000 /
                3600
              ).toFixed(2)
            : "0";
          return `${s.user.firstName} ${s.user.lastName},${s.startTime.toISOString().split("T")[0]},${hours},${s.activityLevel}`;
        }),
      ].join("\n");

      res.send(csv);
    } else if (format === "json") {
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="productivity-report.json"`,
      );

      res.json({
        period: { startDate, endDate },
        sessions: sessionData.map((s) => ({
          user: `${s.user.firstName} ${s.user.lastName}`,
          date: s.startTime.toISOString().split("T")[0],
          startTime: s.startTime,
          endTime: s.endTime,
          hours: s.endTime
            ? (
                (s.endTime.getTime() - s.startTime.getTime()) /
                1000 /
                3600
              ).toFixed(2)
            : 0,
          activityLevel: s.activityLevel,
        })),
      });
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
    console.error("Export report error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

// Get Team Activity Overview
router.get("/team-activity", async (req: Request, res: Response) => {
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

    const date = req.query.date
      ? new Date(req.query.date as string)
      : new Date();
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);

    const todaySessions = await db.query.sessions.findMany({
      where: isGlobalAdmin(req.user)
        ? and(
            gte(sessions.startTime, dayStart),
            lte(sessions.startTime, dayEnd),
          )
        : and(
            gte(sessions.startTime, dayStart),
            lte(sessions.startTime, dayEnd),
            inArray(sessions.userId, await getAccessibleUserIds(req.user)),
          ),
      with: {
        user: true,
        team: true,
      },
    });

    const totalSeconds = todaySessions.reduce((sum, s) => {
      if (s.endTime) {
        return (
          sum + Math.floor((s.endTime.getTime() - s.startTime.getTime()) / 1000)
        );
      }
      return sum;
    }, 0);

    const avgActivityLevel =
      todaySessions.length > 0
        ? Math.round(
            todaySessions.reduce((sum, s) => sum + (s.activityLevel || 0), 0) /
              todaySessions.length,
          )
        : 0;

    const topContributors = [...todaySessions]
      .sort((a, b) => {
        const aDuration = a.endTime
          ? (a.endTime.getTime() - a.startTime.getTime()) / 1000
          : 0;
        const bDuration = b.endTime
          ? (b.endTime.getTime() - b.startTime.getTime()) / 1000
          : 0;
        return bDuration - aDuration;
      })
      .slice(0, 10)
      .map((s) => ({
        userId: s.user.id,
        userName: `${s.user.firstName} ${s.user.lastName}`,
        hoursTracked: s.endTime
          ? (s.endTime.getTime() - s.startTime.getTime()) / 1000 / 3600
          : 0,
        activityLevel: s.activityLevel,
      }));

    res.json({
      date: date.toISOString().split("T")[0],
      totalActiveUsers: new Set(todaySessions.map((s) => s.userId)).size,
      totalHoursTracked: Math.round(totalSeconds / 3600),
      averageActivityLevel: avgActivityLevel,
      topContributors,
      teamBreakdown: [
        {
          departmentId: "default",
          departmentName: "All Teams",
          activeMembers: new Set(todaySessions.map((s) => s.userId)).size,
          totalHours: Math.round(totalSeconds / 3600),
        },
      ],
    });
  } catch (error) {
    console.error("Get team activity error:", error);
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
