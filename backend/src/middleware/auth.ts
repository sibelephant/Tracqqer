import { Request, Response, NextFunction } from "express";
import { verifyToken, TokenPayload } from "../utils/auth.js";

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: {
        code: "401",
        message: "Missing or invalid authorization header",
        timestamp: new Date().toISOString(),
      },
    });
    return;
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);

  if (!payload) {
    res.status(401).json({
      error: {
        code: "401",
        message: "Invalid or expired token",
        timestamp: new Date().toISOString(),
      },
    });
    return;
  }

  req.user = payload;
  next();
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  console.error("Error:", err);

  res.status(500).json({
    error: {
      code: "500",
      message: "Internal server error",
      timestamp: new Date().toISOString(),
    },
  });
}
