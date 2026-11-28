import type { RequestHandler } from "express";
import { findActiveUser } from "../services/auth.service.ts";
import { clearSessionCookie, readSessionToken, sessions } from "../services/session.service.ts";
import { ApiError } from "./error.ts";

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = readSessionToken(req);
  const session = sessions.get(token);
  // Always read Enabled and Role from MySQL: disabling or demoting takes effect immediately.
  const user = session ? await findActiveUser(session.userId) : null;
  if (!user) {
    sessions.delete(token);
    clearSessionCookie(res);
    throw new ApiError(401, "AUTH_REQUIRED", "Vui lòng đăng nhập để tiếp tục.");
  }
  req.authUser = user;
  next();
};
