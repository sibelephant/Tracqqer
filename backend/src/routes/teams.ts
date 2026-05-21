import { Router, Request, Response } from "express";
import { db } from "../db/index.js";
import { teams, teamMembers, teamSettings } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import { canAccessTeam } from "../utils/authorization.js";

const router = Router();

interface CreateTeamBody {
  name: string;
  description?: string;
  icon?: string;
}

// Create Team
router.post(
  "/",
  async (req: Request<{}, {}, CreateTeamBody>, res: Response) => {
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

      const { name, description, icon } = req.body;

      if (!name) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Team name required",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const [newTeam] = await db
        .insert(teams)
        .values({
          name,
          description,
          icon,
          createdBy: req.user.userId,
        })
        .returning();

      // Add creator as owner
      await db.insert(teamMembers).values({
        teamId: newTeam.id,
        userId: req.user.userId,
        role: "owner",
      });

      // Create default settings
      await db.insert(teamSettings).values({
        teamId: newTeam.id,
        screenshotPolicy: {
          enabled: true,
          interval: 300,
          blurByDefault: false,
        },
        trackingPolicy: { minIdleTime: 300, autoStartTracking: false },
        privacy: {
          allowMemberViewScreenshots: true,
          allowManagerViewActivityDetails: true,
        },
        reportingFormats: ["csv", "pdf", "json"],
      });

      res.status(201).json({
        teamId: newTeam.id,
        name: newTeam.name,
        description: newTeam.description,
        createdBy: newTeam.createdBy,
        createdAt: newTeam.createdAt,
        memberCount: 1,
        role: "owner",
      });
    } catch (error) {
      console.error("Create team error:", error);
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

// Get Team
router.get("/:teamId", async (req: Request, res: Response) => {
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

    const { teamId } = req.params;

    const team = await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      with: {
        members: true,
      },
    });

    if (!team) {
      res.status(404).json({
        error: {
          code: "404",
          message: "Team not found",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const userMember = team.members.find((m) => m.userId === req.user!.userId);

    if (!userMember) {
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
      teamId: team.id,
      name: team.name,
      description: team.description,
      icon: team.icon,
      createdBy: team.createdBy,
      createdAt: team.createdAt,
      memberCount: team.members.length,
      role: userMember.role,
    });
  } catch (error) {
    console.error("Get team error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

// List Teams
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

    const limit = parseInt((req.query.limit as string) || "50");
    const offset = parseInt((req.query.offset as string) || "0");

    const userTeams = await db.query.teamMembers.findMany({
      where: eq(teamMembers.userId, req.user.userId),
      with: {
        team: {
          with: {
            members: true,
          },
        },
      },
      limit,
      offset,
    });

    const total = userTeams.length;

    const result = userTeams.map((tm) => ({
      teamId: tm.team.id,
      name: tm.team.name,
      description: tm.team.description,
      icon: tm.team.icon,
      memberCount: tm.team.members.length,
      role: tm.role,
    }));

    res.json({
      teams: result,
      total,
      limit,
      offset,
    });
  } catch (error) {
    console.error("List teams error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

interface UpdateTeamBody {
  name?: string;
  description?: string;
  icon?: string;
}

// Update Team
router.patch(
  "/:teamId",
  async (
    req: Request<{ teamId: string }, {}, UpdateTeamBody>,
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

      const { teamId } = req.params;
      const { name, description, icon } = req.body;

      const team = await db.query.teams.findFirst({
        where: eq(teams.id, teamId),
      });

      if (!team) {
        res.status(404).json({
          error: {
            code: "404",
            message: "Team not found",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const userMember = await db.query.teamMembers.findFirst({
        where: and(
          eq(teamMembers.teamId, teamId),
          eq(teamMembers.userId, req.user.userId),
        ),
      });

      if (
        !userMember ||
        (userMember.role !== "owner" && userMember.role !== "manager")
      ) {
        res.status(403).json({
          error: {
            code: "403",
            message: "Forbidden",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const [updatedTeam] = await db
        .update(teams)
        .set({
          name: name || undefined,
          description: description || undefined,
          icon: icon || undefined,
          updatedAt: new Date(),
        })
        .where(eq(teams.id, teamId))
        .returning();

      res.json({
        teamId: updatedTeam.id,
        name: updatedTeam.name,
        description: updatedTeam.description,
        updatedAt: updatedTeam.updatedAt,
      });
    } catch (error) {
      console.error("Update team error:", error);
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

// Delete Team
router.delete("/:teamId", async (req: Request, res: Response) => {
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

    const { teamId } = req.params;

    const userMember = await db.query.teamMembers.findFirst({
      where: and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, req.user.userId),
      ),
    });

    if (!userMember || userMember.role !== "owner") {
      res.status(403).json({
        error: {
          code: "403",
          message: "Forbidden",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    await db.delete(teams).where(eq(teams.id, teamId));

    res.json({
      message: "Team deleted successfully",
    });
  } catch (error) {
    console.error("Delete team error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

interface AddMemberBody {
  email: string;
  role?: string;
}

// Add Team Member
router.post(
  "/:teamId/members",
  async (
    req: Request<{ teamId: string }, {}, AddMemberBody>,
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

      const { teamId } = req.params;
      const { email, role } = req.body;

      if (!email) {
        res.status(400).json({
          error: {
            code: "400",
            message: "Email required",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const userMember = await db.query.teamMembers.findFirst({
        where: and(
          eq(teamMembers.teamId, teamId),
          eq(teamMembers.userId, req.user.userId),
        ),
      });

      if (!userMember || userMember.role !== "owner") {
        res.status(403).json({
          error: {
            code: "403",
            message: "Forbidden",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Find user by email
      const { users } = await import("../db/schema.js");
      const targetUser = await db.query.users.findFirst({
        where: eq(users.email, email),
      });

      if (!targetUser) {
        res.status(404).json({
          error: {
            code: "404",
            message: "User not found",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const [newMember] = await db
        .insert(teamMembers)
        .values({
          teamId,
          userId: targetUser.id,
          role: role || "member",
          status: "active",
        })
        .returning();

      res.status(201).json({
        memberId: newMember.id,
        userId: targetUser.id,
        email: targetUser.email,
        firstName: targetUser.firstName,
        lastName: targetUser.lastName,
        role: newMember.role,
        joinedAt: newMember.joinedAt,
        status: newMember.status,
      });
    } catch (error) {
      console.error("Add member error:", error);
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

// List Team Members
router.get("/:teamId/members", async (req: Request, res: Response) => {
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

    const { teamId } = req.params;
    const limit = parseInt((req.query.limit as string) || "50");
    const offset = parseInt((req.query.offset as string) || "0");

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

    const teamMembers_ = await db.query.teamMembers.findMany({
      where: eq(teamMembers.teamId, teamId),
      with: {
        user: true,
      },
      limit,
      offset,
    });

    const result = teamMembers_.map((tm) => ({
      memberId: tm.id,
      userId: tm.user.id,
      email: tm.user.email,
      firstName: tm.user.firstName,
      lastName: tm.user.lastName,
      role: tm.role,
      joinedAt: tm.joinedAt,
      status: tm.status,
    }));

    res.json({
      members: result,
      total: teamMembers_.length,
      limit,
      offset,
    });
  } catch (error) {
    console.error("List members error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

interface UpdateMemberBody {
  role: string;
}

// Update Team Member
router.patch(
  "/:teamId/members/:memberId",
  async (
    req: Request<{ teamId: string; memberId: string }, {}, UpdateMemberBody>,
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

      const { teamId, memberId } = req.params;
      const { role } = req.body;

      const userMember = await db.query.teamMembers.findFirst({
        where: and(
          eq(teamMembers.teamId, teamId),
          eq(teamMembers.userId, req.user.userId),
        ),
      });

      if (!userMember || userMember.role !== "owner") {
        res.status(403).json({
          error: {
            code: "403",
            message: "Forbidden",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const [updatedMember] = await db
        .update(teamMembers)
        .set({ role })
        .where(and(eq(teamMembers.id, memberId), eq(teamMembers.teamId, teamId)))
        .returning();

      if (!updatedMember) {
        res.status(404).json({
          error: {
            code: "404",
            message: "Member not found",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.json({
        memberId: updatedMember.id,
        userId: updatedMember.userId,
        role: updatedMember.role,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Update member error:", error);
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

// Remove Team Member
router.delete(
  "/:teamId/members/:memberId",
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

      const { teamId, memberId } = req.params;

      const userMember = await db.query.teamMembers.findFirst({
        where: and(
          eq(teamMembers.teamId, teamId),
          eq(teamMembers.userId, req.user.userId),
        ),
      });

      if (!userMember || userMember.role !== "owner") {
        res.status(403).json({
          error: {
            code: "403",
            message: "Forbidden",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const [removedMember] = await db
        .delete(teamMembers)
        .where(and(eq(teamMembers.id, memberId), eq(teamMembers.teamId, teamId)))
        .returning();

      if (!removedMember) {
        res.status(404).json({
          error: {
            code: "404",
            message: "Member not found",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.json({
        message: "Member removed from team",
      });
    } catch (error) {
      console.error("Remove member error:", error);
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

// Get Team Settings
router.get("/:teamId/settings", async (req: Request, res: Response) => {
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

    const { teamId } = req.params;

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

    const settings = await db.query.teamSettings.findFirst({
      where: eq(teamSettings.teamId, teamId),
    });

    if (!settings) {
      res.status(404).json({
        error: {
          code: "404",
          message: "Settings not found",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    res.json({
      teamId: settings.teamId,
      settings: {
        screenshotPolicy: settings.screenshotPolicy,
        trackingPolicy: settings.trackingPolicy,
        privacy: settings.privacy,
        reporting: {
          exportFormats: settings.reportingFormats,
        },
      },
    });
  } catch (error) {
    console.error("Get settings error:", error);
    res.status(500).json({
      error: {
        code: "500",
        message: "Internal server error",
        timestamp: new Date().toISOString(),
      },
    });
  }
});

interface UpdateSettingsBody {
  settings: {
    screenshotPolicy?: Record<string, unknown>;
    trackingPolicy?: Record<string, unknown>;
    privacy?: Record<string, unknown>;
  };
}

// Update Team Settings
router.patch(
  "/:teamId/settings",
  async (
    req: Request<{ teamId: string }, {}, UpdateSettingsBody>,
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

      const { teamId } = req.params;
      const { settings } = req.body;

      const userMember = await db.query.teamMembers.findFirst({
        where: and(
          eq(teamMembers.teamId, teamId),
          eq(teamMembers.userId, req.user.userId),
        ),
      });

      if (
        !userMember ||
        (userMember.role !== "owner" && userMember.role !== "manager")
      ) {
        res.status(403).json({
          error: {
            code: "403",
            message: "Forbidden",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const [updatedSettings] = await db
        .update(teamSettings)
        .set({
          screenshotPolicy: settings.screenshotPolicy || undefined,
          trackingPolicy: settings.trackingPolicy || undefined,
          privacy: settings.privacy || undefined,
          updatedAt: new Date(),
        })
        .where(eq(teamSettings.teamId, teamId))
        .returning();

      res.json({
        teamId: updatedSettings.teamId,
        settings: {
          screenshotPolicy: updatedSettings.screenshotPolicy,
          trackingPolicy: updatedSettings.trackingPolicy,
          privacy: updatedSettings.privacy,
          reporting: {
            exportFormats: updatedSettings.reportingFormats,
          },
        },
        updatedAt: updatedSettings.updatedAt,
      });
    } catch (error) {
      console.error("Update settings error:", error);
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
