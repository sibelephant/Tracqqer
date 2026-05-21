import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { db } from "../db/index.js";
import { screenshots, sessions } from "../db/schema.js";
import { eq, desc, sql } from "drizzle-orm";
import { getAuthorizedSession } from "../utils/authorization.js";

const router = Router();

// Throttle configuration for screenshots
const captureScreenshotLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 30, // Limit each IP or user to 30 requests per 5 mins
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.user?.userId || req.ip || "unknown";
  },
  message: {
    error: {
      code: "429",
      message: "Too many screenshots captured, please try again later.",
      timestamp: new Date().toISOString(),
    },
  },
});

interface CaptureScreenshotBody {
  sessionId: string;
  imageData: string;
  timestamp: string;
  blurEnabled: boolean;
}

// Capture Screenshot
router.post(
  "/capture",
  captureScreenshotLimiter,
  async (req: Request<{}, {}, CaptureScreenshotBody>, res: Response) => {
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

      const { sessionId, imageData, timestamp, blurEnabled } = req.body;

      if (!sessionId || !imageData) {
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

      // Generate image URL (in production, upload to cloud storage)
      const imageUrl = `https://storage.example.com/screenshots/${sessionId}/${Date.now()}.jpg`;

      const [newScreenshot] = await db
        .insert(screenshots)
        .values({
          sessionId,
          timestamp: new Date(timestamp),
          imageUrl,
          imageSize: imageData.length,
          blurred: blurEnabled,
        })
        .returning();

      res.status(201).json({
        screenshotId: newScreenshot.id,
        sessionId: newScreenshot.sessionId,
        timestamp: newScreenshot.timestamp,
        blurred: newScreenshot.blurred,
        url: newScreenshot.imageUrl,
        size: newScreenshot.imageSize,
      });
    } catch (error) {
      console.error("Capture screenshot error:", error);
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

// Get Screenshot
router.get("/:screenshotId", async (req: Request, res: Response) => {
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

    const { screenshotId } = req.params;
    const includeImage = req.query.includeImage === "true";

    const screenshot = await db.query.screenshots.findFirst({
      where: eq(screenshots.id, screenshotId),
      with: {
        session: true,
      },
    });

    if (!screenshot) {
      res.status(404).json({
        error: {
          code: "404",
          message: "Screenshot not found",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const authorizedSession = await getAuthorizedSession(
      screenshot.sessionId,
      req.user,
    );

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

    res.json({
      screenshotId: screenshot.id,
      sessionId: screenshot.sessionId,
      timestamp: screenshot.timestamp,
      blurred: screenshot.blurred,
      url: screenshot.imageUrl,
      size: screenshot.imageSize,
      ...(includeImage && { imageData: "base64_encoded_data_here" }),
    });
  } catch (error) {
    console.error("Get screenshot error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

// List Session Screenshots
router.get(
  "/sessions/:sessionId/screenshots",
  async (req: Request, res: Response) => {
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

      const [sessionScreenshots, [{ count }]] = await Promise.all([
        db.query.screenshots.findMany({
          where: eq(screenshots.sessionId, sessionId),
          limit: Math.min(100, Math.max(1, limit)), // cap at 100 limit
          offset: Math.max(0, offset),
          orderBy: [desc(screenshots.timestamp)],
        }),
        db
          .select({ count: sql<number>`count(*)` })
          .from(screenshots)
          .where(eq(screenshots.sessionId, sessionId)),
      ]);

      const result = sessionScreenshots.map((s) => ({
        screenshotId: s.id,
        timestamp: s.timestamp,
        blurred: s.blurred,
        url: s.imageUrl,
      }));

      res.json({
        screenshots: result,
        total: Number(count) || 0,
        limit,
        offset,
      });
    } catch (error) {
      console.error("List screenshots error:", error);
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

interface UpdatePrivacyBody {
  blurred: boolean;
  blurType?: string;
}

// Update Privacy Settings
router.patch(
  "/:screenshotId/privacy",
  async (
    req: Request<{ screenshotId: string }, {}, UpdatePrivacyBody>,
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

      const { screenshotId } = req.params;
      const { blurred, blurType } = req.body;

      const screenshot = await db.query.screenshots.findFirst({
        where: eq(screenshots.id, screenshotId),
        with: {
          session: true,
        },
      });

      if (!screenshot) {
        res.status(404).json({
          error: {
            code: "404",
            message: "Screenshot not found",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      if (screenshot.session.userId !== req.user.userId) {
        res.status(403).json({
          error: {
            code: "403",
            message: "Forbidden",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const [updatedScreenshot] = await db
        .update(screenshots)
        .set({
          blurred,
          blurType: blurType || undefined,
        })
        .where(eq(screenshots.id, screenshotId))
        .returning();

      res.json({
        screenshotId: updatedScreenshot.id,
        blurred: updatedScreenshot.blurred,
        blurType: updatedScreenshot.blurType,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Update privacy error:", error);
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

export default router;
