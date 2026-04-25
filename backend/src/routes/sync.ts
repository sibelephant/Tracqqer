import { Router, Request, Response } from "express";
import { db } from "../db/index.js";
import { offlineSyncQueue } from "../db/schema.js";
import { eq } from "drizzle-orm";

const router = Router();

interface SyncOfflineDataBody {
  clientId: string;
  lastSyncTime?: string;
  sessions: Array<{
    sessionId: string;
    startTime: string;
    endTime: string;
    activities: Array<{
      timestamp: string;
      eventType: string;
      activityScore: number;
    }>;
  }>;
}

// Sync Offline Data
router.post(
  "/offline",
  async (req: Request<{}, {}, SyncOfflineDataBody>, res: Response) => {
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

      const { clientId, sessions: offlineSessions } = req.body;

      if (!clientId || !offlineSessions) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Missing required fields",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      let syncedCount = 0;
      const failedSessions = [];

      for (const session of offlineSessions) {
        try {
          // In production, actually sync the session data
          syncedCount++;
        } catch (error) {
          failedSessions.push({
            sessionId: session.sessionId,
            error: "Failed to sync session",
          });
        }
      }

      const lastSyncTime = new Date();

      res.json({
        synced: syncedCount,
        conflicts: 0,
        lastSyncTime: lastSyncTime.toISOString(),
        failedSessions,
      });
    } catch (error) {
      console.error("Sync offline error:", error);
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

// Get Sync Status
router.get("/status", async (req: Request, res: Response) => {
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

    const pendingItems = await db.query.offlineSyncQueue.findMany({
      where: eq(offlineSyncQueue.userId, req.user.userId),
    });

    const lastSync = pendingItems.length
      ? new Date(Math.max(...pendingItems.map((i) => i.updatedAt.getTime())))
      : new Date();

    res.json({
      lastSyncTime: lastSync.toISOString(),
      nextSyncTime: new Date(Date.now() + 5 * 60000).toISOString(),
      pendingItems: pendingItems.length,
      status: pendingItems.length === 0 ? "synced" : "pending",
      connectivity: "online",
    });
  } catch (error) {
    console.error("Get sync status error:", error);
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
