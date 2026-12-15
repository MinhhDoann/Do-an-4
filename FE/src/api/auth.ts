import type { AuthUser, SignUpInput } from "../types";
import { ApiError, requestJson as authJson } from "./client";

function readUser(data: unknown): AuthUser {
  if (typeof data === "object" && data !== null && "user" in data) {
    const user = data.user;
    if (typeof user === "object" && user !== null && "id" in user && "name" in user
      && "email" in user && "phone" in user && "role" in user
      && typeof user.id === "string" && /^[1-9]\d*$/.test(user.id)
      && typeof user.name === "string" && typeof user.email === "string"
      && (user.phone === null || typeof user.phone === "string")
      && (user.role === "USER" || user.role === "ADMIN")) {
      return { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role };
    }
  }
  throw new Error("Dữ liệu tài khoản không hợp lệ. Vui lòng thử lại sau.");
}

export async function getCurrentUser(signal?: AbortSignal): Promise<AuthUser | null> {
  try { return readUser(await authJson("/api/auth/me", undefined, signal)); }
  catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function login(email: string, password: string): Promise<AuthUser> {
  return readUser(await authJson("/api/auth/login", { email, password }));
}

export async function signUp(input: SignUpInput): Promise<AuthUser> {
  return readUser(await authJson("/api/auth/sign-up", input));
}

export async function logout(): Promise<void> { await authJson("/api/auth/logout", {}); }
