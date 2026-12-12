import { ApiError } from "../middleware/error.ts";

export function readId(value: unknown): string {
  const id = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
  if (typeof id !== "string" || !/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) {
    throw new ApiError(400, "INVALID_ID", "Mã suất, ghế hoặc đơn không hợp lệ.");
  }
  return id;
}
