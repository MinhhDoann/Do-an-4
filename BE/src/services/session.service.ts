import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { secureCookie, sessionCookieName, sessionLifetimeMs } from "../config/auth.ts";
import { ApiError } from "../middleware/error.ts";

interface Session { userId: string; expiresAt: number; }

// Development store: a server restart invalidates all sessions; use one BE process.
// Only a digest of the random token is stored on the server.
export class SessionStore {
  private readonly sessions = new Map<string, Session>();
  private readonly lifetimeMs: number;

  constructor(lifetimeMs = sessionLifetimeMs) { this.lifetimeMs = lifetimeMs; }

  private key(token: string) { return createHash("sha256").update(token).digest("hex"); }

  create(userId: string): string {
    const now = Date.now();
    for (const [key, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(key);
    }
    if (this.sessions.size >= 10000) {
      throw new ApiError(503, "SESSION_LIMIT", "Có quá nhiều phiên đăng nhập. Vui lòng thử lại sau.");
    }
    const token = randomBytes(32).toString("base64url");
    this.sessions.set(this.key(token), { userId, expiresAt: now + this.lifetimeMs });
    return token;
  }

  get(token: string | undefined): Session | undefined {
    if (!token) return;
    const key = this.key(token);
    const session = this.sessions.get(key);
    if (session && session.expiresAt > Date.now()) return session;
    this.sessions.delete(key);
  }

  delete(token: string | undefined) {
    if (token) this.sessions.delete(this.key(token));
  }
}

export const sessions = new SessionStore();

export function readSessionToken(req: Request): string | undefined {
  const cookies = (req.headers.cookie ?? "").split(";").map((cookie) => cookie.trim());
  const prefix = `${sessionCookieName}=`;
  const token = cookies.find((cookie) => cookie.startsWith(prefix))?.slice(prefix.length);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

const cookieOptions = { httpOnly: true, secure: secureCookie, sameSite: "lax" as const, path: "/api" };

export function setSessionCookie(res: Response, token: string) {
  res.cookie(sessionCookieName, token, { ...cookieOptions, maxAge: sessionLifetimeMs });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(sessionCookieName, cookieOptions);
}
