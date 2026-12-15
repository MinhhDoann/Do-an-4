import type { LiveShow, ShowTimeResponse } from "../types";
import { getJson } from "./client";

const monthFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
});

export function showMonth(date: string): string {
  const parts = monthFormat.formatToParts(new Date(date));
  return `${parts.find((part) => part.type === "year")!.value}-${parts.find((part) => part.type === "month")!.value}`;
}

export function isShowTime(value: unknown): value is ShowTimeResponse {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return ["id", "showId"].every((key) => typeof row[key] === "string" && /^\d+$/.test(row[key]))
    && ["name", "place", "address"].every((key) => typeof row[key] === "string")
    && ["info", "image"].every((key) => row[key] === null || typeof row[key] === "string")
    && ["startAt", "endAt"].every((key) => typeof row[key] === "string" && Number.isFinite(Date.parse(row[key])))
    && (row.price === null || (typeof row.price === "string" && /^\d+$/.test(row.price)));
}

export async function getShows(signal?: AbortSignal): Promise<LiveShow[]> {
  const data = await getJson("/api/shows", signal);
  if (!Array.isArray(data) || !data.every(isShowTime)) {
    throw new Error("Dữ liệu lịch diễn không hợp lệ. Vui lòng thử lại sau.");
  }
  return data.map((row) => ({
    id: row.id,
    showId: row.showId,
    name: row.name,
    note: "",
    type: "Suất diễn",
    date: row.startAt,
    price: row.price,
    image: row.image?.trim() || "/images/live.jpg",
    imageAlt: row.image?.trim() ? row.name : "Ảnh minh họa không gian âm nhạc",
    theme: "warm",
    label: "",
    place: row.place,
    address: row.address,
    text: row.info?.trim() || "Thông tin chương trình đang được cập nhật.",
  }));
}
