import express from "express";
import authRoutes from "./routes/auth.js";
import teamsRoutes from "./routes/teams.js";
import sessionsRoutes from "./routes/sessions.js";
import screenshotsRoutes from "./routes/screenshots.js";
import activityRoutes from "./routes/activity.js";
import syncRoutes from "./routes/sync.js";
import timesheetsRoutes from "./routes/timesheets.js";
import reportsRoutes from "./routes/reports.js";
import { authMiddleware, errorHandler } from "./middleware/auth.js";
import { testConnection } from "./db/index.js";

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Public routes
app.use("/v1/auth", authRoutes);

// Protected routes
app.use(authMiddleware);
app.use("/v1/teams", teamsRoutes);
app.use("/v1/sessions", sessionsRoutes);
app.use("/v1/screenshots", screenshotsRoutes);
app.use("/v1/activity", activityRoutes);
app.use("/v1/sync", syncRoutes);
app.use("/v1/timesheets", timesheetsRoutes);
app.use("/v1/reports", reportsRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: "404",
      message: "Not found",
      timestamp: new Date().toISOString(),
    },
  });
});

// Error handler
app.use(errorHandler);

// Start server
async function start() {
  try {
    const dbConnected = await testConnection();

    if (!dbConnected) {
      console.error("Failed to connect to database. Exiting.");
      process.exit(1);
    }

    app.listen(PORT, () => {
      console.log(`✓ Server running on port ${PORT}`);
      console.log(`✓ API base URL: http://localhost:${PORT}/v1`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

start();
