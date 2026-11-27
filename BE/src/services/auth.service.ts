import type { RowDataPacket } from "mysql2";
import { db } from "../db.ts";
import { ApiError } from "../middleware/error.ts";
import type { AuthUser, SignUpInput } from "../types/auth.ts";
import { hashPassword, verifyPassword } from "./password.service.ts";

interface UserRow extends RowDataPacket, AuthUser { enabled: number; }
interface PasswordRow extends UserRow { passwordHash: string; }
const publicColumns = "CAST(Id AS CHAR) AS id, Name AS name, Email AS email, Phone AS phone, Role AS role, Enabled AS enabled";

function publicUser(row: UserRow): AuthUser {
  return { id: row.id, name: row.name, email: row.email, phone: row.phone, role: row.role };
}

export async function findActiveUser(id: string): Promise<AuthUser | null> {
  const [rows] = await db.execute<UserRow[]>(`SELECT ${publicColumns} FROM Users WHERE Id = ? LIMIT 1`, [id]);
  const row = rows[0];
  return row?.enabled === 1 ? publicUser(row) : null;
}

export async function signUp(input: SignUpInput): Promise<AuthUser> {
  const passwordHash = await hashPassword(input.password);
  try {
    // Role and Enabled are server-controlled, regardless of extra request fields.
    await db.execute(
      "INSERT INTO Users (Name, Email, Phone, PasswordHash, Role, Enabled) VALUES (?, ?, ?, ?, 'USER', 1)",
      [input.name, input.email, input.phone, passwordHash],
    );
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY") {
      throw new ApiError(409, "EMAIL_EXISTS", "Email này đã được đăng ký. Vui lòng dùng email khác hoặc đăng nhập.");
    }
    throw error;
  }
  // Query by unique email instead of converting a potentially large insertId to Number.
  const [rows] = await db.execute<UserRow[]>(`SELECT ${publicColumns} FROM Users WHERE Email = ? LIMIT 1`, [input.email]);
  if (!rows[0]) throw new Error("Cannot read the new account.");
  return publicUser(rows[0]);
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const [rows] = await db.execute<PasswordRow[]>(
    `SELECT ${publicColumns}, PasswordHash AS passwordHash FROM Users WHERE Email = ? LIMIT 1`, [email],
  );
  const row = rows[0];
  const matches = await verifyPassword(password, row?.passwordHash);
  if (!row || !matches || row.enabled !== 1) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị tắt.");
  }
  return publicUser(row);
}
