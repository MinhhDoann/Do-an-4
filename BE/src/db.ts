import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

function port(value: string | undefined, fallback: number): number {
  const result = Number(value ?? fallback);
  if (!Number.isInteger(result) || result < 1 || result > 65535) {
    throw new Error("Port must be a number from 1 to 65535.");
  }
  return result;
}

export const apiPort = port(process.env.PORT, 3001);

const host = process.env.DB_HOST || "127.0.0.1";
const isLocal = ["127.0.0.1", "localhost", "::1"].includes(host);

export const db = mysql.createPool({
  host,
  port: port(process.env.DB_PORT, 3306),
  database: process.env.DB_NAME || "lululola",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD ?? "",
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 20,
  connectTimeout: 5000,
  charset: "utf8mb4",
  timezone: "Z",
  supportBigNumbers: true,
  bigNumberStrings: true,
  // Allow the RSA key exchange only for a server on this computer.
  allowPublicKeyRetrieval: isLocal,
  multipleStatements: false,
});

interface DbRow extends RowDataPacket { name: string; tableCount: number; }

export async function checkDb() {
  const [rows] = await db.execute<DbRow[]>(
    "SELECT DATABASE() AS name, COUNT(*) AS tableCount FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'"
  );
  return { name: rows[0].name, tableCount: Number(rows[0].tableCount) };
}

export function dbError(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error
    ? String(error.code) : "";
  switch (code) {
    case "ER_ACCESS_DENIED_ERROR":
      return "Sai tai khoan hoac mat khau MySQL. Kiem tra BE/.env.";
    case "ER_BAD_DB_ERROR":
      return "Khong tim thay database. Kiem tra DB_NAME trong BE/.env.";
    case "ECONNREFUSED":
    case "ETIMEDOUT":
      return "Khong ket noi duoc MySQL. Kiem tra dich vu va cong trong BE/.env.";
    default:
      return "Khong doc duoc database. Kiem tra quyen tai khoan va schema.";
  }
}
