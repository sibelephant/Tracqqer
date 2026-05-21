import { Router, Request, Response } from "express";
import { db } from "../db/index.js";
import { users, refreshTokens } from "../db/schema.js";
import { eq, and, gt } from "drizzle-orm";
import { authMiddleware } from "../middleware/auth.js";
import {
  generateToken,
  generateRefreshToken,
  getRefreshTokenExpiresAt,
  hashPassword,
  comparePassword,
  verifyRefreshToken,
} from "../utils/auth.js";

const router = Router();

async function persistRefreshToken(userId: string, token: string) {
  await db.insert(refreshTokens).values({
    userId,
    token,
    expiresAt: getRefreshTokenExpiresAt(),
  });
}

interface RegisterBody {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  timezone?: string;
}

// Register
router.post(
  "/register",
  async (req: Request<{}, {}, RegisterBody>, res: Response) => {
    try {
      const { email, password, firstName, lastName, timezone } = req.body;

      if (!email || !password || !firstName || !lastName) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Missing required fields",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const existingUser = await db.query.users.findFirst({
        where: eq(users.email, email),
      });

      if (existingUser) {
        res.status(409).json({
          error: {
            code: "409",
            message: "Email already registered",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const hashedPassword = await hashPassword(password);

      const [newUser] = await db
        .insert(users)
        .values({
          email,
          password: hashedPassword,
          firstName,
          lastName,
          timezone: timezone || "UTC",
        })
        .returning();

      const token = generateToken({
        userId: newUser.id,
        email: newUser.email,
        role: newUser.role!,
      });

      const refreshToken = generateRefreshToken({
        userId: newUser.id,
        email: newUser.email,
        role: newUser.role!,
      });

      await persistRefreshToken(newUser.id, refreshToken);

      res.status(201).json({
        userId: newUser.id,
        email: newUser.email,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        token,
        refreshToken,
        expiresIn: 604800,
      });
    } catch (error) {
      console.error("Register error:", error);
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

interface LoginBody {
  email: string;
  password: string;
  rememberMe?: boolean;
}

// Login
router.post(
  "/login",
  async (req: Request<{}, {}, LoginBody>, res: Response) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Email and password required",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const user = await db.query.users.findFirst({
        where: eq(users.email, email),
      });

      if (!user) {
        res.status(401).json({
          error: {
            code: "401",
            message: "Invalid credentials",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const passwordMatch = await comparePassword(password, user.password);

      if (!passwordMatch) {
        res.status(401).json({
          error: {
            code: "401",
            message: "Invalid credentials",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const token = generateToken({
        userId: user.id,
        email: user.email,
        role: user.role!,
      });

      const refreshToken = generateRefreshToken({
        userId: user.id,
        email: user.email,
        role: user.role!,
      });

      await persistRefreshToken(user.id, refreshToken);

      res.json({
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        token,
        refreshToken,
        expiresIn: 604800,
      });
    } catch (error) {
      console.error("Login error:", error);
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

interface RefreshBody {
  refreshToken: string;
}

// Refresh Token
router.post(
  "/refresh",
  async (req: Request<{}, {}, RefreshBody>, res: Response) => {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Refresh token required",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const payload = verifyRefreshToken(refreshToken);

      if (!payload) {
        res.status(401).json({
          error: {
            code: "401",
            message: "Invalid refresh token",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const storedRefreshToken = await db.query.refreshTokens.findFirst({
        where: and(
          eq(refreshTokens.token, refreshToken),
          eq(refreshTokens.userId, payload.userId),
          gt(refreshTokens.expiresAt, new Date()),
        ),
      });

      if (!storedRefreshToken) {
        res.status(401).json({
          error: {
            code: "401",
            message: "Invalid refresh token",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const newToken = generateToken(payload);
      const newRefreshToken = generateRefreshToken(payload);

      await db
        .delete(refreshTokens)
        .where(eq(refreshTokens.id, storedRefreshToken.id));
      await persistRefreshToken(payload.userId, newRefreshToken);

      res.json({
        token: newToken,
        refreshToken: newRefreshToken,
        expiresIn: 604800,
      });
    } catch (error) {
      console.error("Refresh error:", error);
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

interface LogoutBody {
  refreshToken?: string;
}

// Logout
router.post(
  "/logout",
  async (req: Request<{}, {}, LogoutBody>, res: Response) => {
    try {
      const { refreshToken } = req.body;

      if (refreshToken) {
        await db
          .delete(refreshTokens)
          .where(eq(refreshTokens.token, refreshToken));
      }

      res.json({
        message: "Successfully logged out",
      });
    } catch (error) {
      console.error("Logout error:", error);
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

// Get Current User
router.get("/me", authMiddleware, async (req: Request, res: Response) => {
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

    const user = await db.query.users.findFirst({
      where: eq(users.id, req.user.userId),
    });

    if (!user) {
      res.status(404).json({
        error: {
          code: "404",
          message: "User not found",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    res.json({
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      timezone: user.timezone,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  } catch (error) {
    console.error("Get user error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

interface UpdateProfileBody {
  firstName?: string;
  lastName?: string;
  timezone?: string;
  preferences?: {
    screenshotEnabled?: boolean;
    blurByDefault?: boolean;
    notificationsEnabled?: boolean;
  };
}

// Update User Profile
router.patch(
  "/me",
  authMiddleware,
  async (req: Request<{}, {}, UpdateProfileBody>, res: Response) => {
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

      const { firstName, lastName, timezone, preferences } = req.body;

      const [updatedUser] = await db
        .update(users)
        .set({
          firstName: firstName || undefined,
          lastName: lastName || undefined,
          timezone: timezone || undefined,
          preferences: preferences || undefined,
          updatedAt: new Date(),
        })
        .where(eq(users.id, req.user.userId))
        .returning();

      res.json({
        userId: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        timezone: updatedUser.timezone,
        preferences: updatedUser.preferences,
        updatedAt: updatedUser.updatedAt,
      });
    } catch (error) {
      console.error("Update profile error:", error);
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

interface ChangePasswordBody {
  currentPassword: string;
  newPassword: string;
}

// Change Password
router.post(
  "/change-password",
  authMiddleware,
  async (req: Request<{}, {}, ChangePasswordBody>, res: Response) => {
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

      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Current and new password required",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const user = await db.query.users.findFirst({
        where: eq(users.id, req.user.userId),
      });

      if (!user) {
        res.status(404).json({
          error: {
            code: "404",
            message: "User not found",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const passwordMatch = await comparePassword(
        currentPassword,
        user.password,
      );

      if (!passwordMatch) {
        res.status(401).json({
          error: {
            code: "401",
            message: "Current password is incorrect",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const hashedPassword = await hashPassword(newPassword);

      await db
        .update(users)
        .set({
          password: hashedPassword,
          updatedAt: new Date(),
        })
        .where(eq(users.id, req.user.userId));

      res.json({
        message: "Password updated successfully",
      });
    } catch (error) {
      console.error("Change password error:", error);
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
