import type { RequestHandler } from "express";
import { ApiError } from "./error.ts";

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.authUser) throw new ApiError(401, "AUTH_REQUIRED", "Vui lòng đăng nhập để tiếp tục.");
  if (req.authUser.role !== "ADMIN") {
    throw new ApiError(403, "ADMIN_REQUIRED", "Bạn không có quyền quản trị.");
  }
  next();
};
