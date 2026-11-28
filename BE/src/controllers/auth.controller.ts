import type { RequestHandler } from "express";
import { ApiError } from "../middleware/error.ts";
import * as auth from "../services/auth.service.ts";
import { clearSessionCookie, readSessionToken, sessions, setSessionCookie } from "../services/session.service.ts";

function bodyObject(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApiError(400, "INVALID_INPUT", "Vui lòng điền thông tin đăng nhập.");
  }
  return value as Record<string, unknown>;
}

function emailInput(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || /[\x00-\x1f\x7f]/.test(email) || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    throw new ApiError(400, "INVALID_EMAIL", "Vui lòng nhập email hợp lệ (tối đa 254 ký tự).");
  }
  return email;
}

function passwordInput(value: unknown, isNew: boolean): string {
  if (typeof value !== "string" || value.length === 0 || value.includes("\0")
    || Buffer.byteLength(value, "utf8") > 72 || (isNew && [...value].length < 12)) {
    throw new ApiError(400, "INVALID_PASSWORD", "Mật khẩu cần ít nhất 12 ký tự và tối đa 72 byte UTF-8.");
  }
  // Passwords are never trimmed or normalized.
  return value;
}

export const signUp: RequestHandler = async (req, res) => {
  const body = bodyObject(req.body);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || [...name].length > 100 || /[\x00-\x1f\x7f]/.test(name)) {
    throw new ApiError(400, "INVALID_NAME", "Họ tên cần từ 1 đến 100 ký tự.");
  }
  const phone = body.phone === undefined || body.phone === null || body.phone === "" ? null
    : typeof body.phone === "string" ? body.phone.trim() : "invalid";
  if (phone !== null && (phone.length > 20 || !/^\+?[0-9][0-9 ()-]{5,19}$/.test(phone))) {
    throw new ApiError(400, "INVALID_PHONE", "Số điện thoại cần từ 6 đến 20 ký tự, gồm số và dấu +, -, ( ).");
  }
  const user = await auth.signUp({ name, phone, email: emailInput(body.email), password: passwordInput(body.password, true) });
  // Sign-up does not replace any existing session; the user signs in separately.
  res.status(201).json({ user });
};

export const login: RequestHandler = async (req, res) => {
  const body = bodyObject(req.body);
  const user = await auth.login(emailInput(body.email), passwordInput(body.password, false));
  const token = sessions.create(user.id);
  sessions.delete(readSessionToken(req));
  setSessionCookie(res, token);
  res.json({ user });
};

export const logout: RequestHandler = (req, res) => {
  sessions.delete(readSessionToken(req));
  clearSessionCookie(res);
  res.json({ message: "Đã đăng xuất." });
};

export const me: RequestHandler = (req, res) => { res.json({ user: req.authUser }); };
