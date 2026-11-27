import type { RequestHandler } from "express";
import { trustedOrigins } from "../config/auth.ts";
import { ApiError } from "./error.ts";

export const protectAuthRequest: RequestHandler = (req, _res, next) => {
  if (req.method === "GET") { next(); return; }
  const origin = req.get("origin");
  // The custom header cannot be submitted by a cross-site HTML form.
  // Cross-origin fetches need a preflight, and this API does not enable CORS.
  if (req.get("x-csrf-protection") !== "1" || (origin !== undefined && !trustedOrigins.has(origin))) {
    throw new ApiError(403, "UNTRUSTED_REQUEST", "Yêu cầu không hợp lệ. Vui lòng tải lại trang và thử lại.");
  }
  if (!req.is("application/json")) {
    throw new ApiError(415, "JSON_REQUIRED", "Vui lòng gửi dữ liệu JSON.");
  }
  next();
};

// Fixed windows and a bounded store keep password hashing abuse under control locally.
export function createAuthRateLimit(limit = 20, windowMs = 15 * 60 * 1000): RequestHandler {
  const attempts = new Map<string, { count: number; resetAt: number }>();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, entry] of attempts) {
      if (entry.resetAt <= now) attempts.delete(key);
    }
    const key = req.ip ?? "unknown";
    let entry = attempts.get(key);
    if (!entry) {
      if (attempts.size >= 10000) {
        throw new ApiError(429, "TOO_MANY_ATTEMPTS", "Có quá nhiều yêu cầu. Vui lòng thử lại sau.");
      }
      entry = { count: 0, resetAt: now + windowMs };
      attempts.set(key, entry);
    }
    if (++entry.count > limit) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new ApiError(429, "TOO_MANY_ATTEMPTS", "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.");
    }
    next();
  };
}
