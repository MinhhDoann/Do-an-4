import { readFile } from "node:fs/promises";
import type { RowDataPacket } from "mysql2";
import { db } from "./db.ts";

// Explicit setup for an existing schema. Never run DDL when starting the API.
const sql = await readFile(new URL("../../SQL/Lululola.sql", import.meta.url), "utf8");
const connection = await db.getConnection();
try {
  for (const name of ["ClearHolds", "NewOrder", "SendPayment", "VoidOrder", "CheckPayment", "ExpireOrders"]) {
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT 1 FROM information_schema.routines WHERE ROUTINE_SCHEMA = DATABASE() AND ROUTINE_TYPE = 'PROCEDURE' AND ROUTINE_NAME = ?",
      [name],
    );
    if (rows.length) {
      console.log(name, "already installed");
      continue;
    }
    const start = sql.indexOf("CREATE PROCEDURE " + name + "(");
    const end = sql.indexOf("END$$", start);
    if (start < 0 || end < 0) throw new Error("Missing SQL definition for " + name);
    await connection.query(sql.slice(start, end + 3));
    console.log(name, "installed");
  }
} catch (error) {
  console.error("Booking setup failed", (error as { code?: string }).code);
  process.exitCode = 1;
} finally {
  connection.release();
  await db.end();
}
