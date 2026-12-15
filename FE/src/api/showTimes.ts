import type { ShowTimeResponse } from "../types";
import { requestJson } from "./client";
import { isShowTime } from "./shows";

export const seatStates = {
  AVAILABLE: "Còn trống", HELD: "Đang giữ", REVIEW: "Chờ duyệt", SOLD: "Đã bán", BLOCKED: "Đã khóa",
};

export interface Seat {
  id: string; name: string; areaId: string; areaName: string; price: string;
  x: number; y: number; color: string; state: keyof typeof seatStates;
}

export interface ShowDetail extends ShowTimeResponse {
  state: "OPEN" | "CLOSED"; canBook: boolean; serverTime: string; bookingClosesAt: string;
  map: { id: string; name: string; width: number; height: number };
}
export interface SeatPlan extends ShowDetail { seats: Seat[] }

export function isId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
}
export function isAmount(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,18}$/.test(value);
}
export function isTime(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function validDetail(data: unknown, id: string): data is ShowDetail {
  if (!isShowTime(data) || data.id !== id) return false;
  const show = data as ShowDetail;
  return (show.state === "OPEN" || show.state === "CLOSED") && typeof show.canBook === "boolean"
    && isTime(show.serverTime) && isTime(show.bookingClosesAt) && isId(show.map?.id)
    && typeof show.map.name === "string" && Number.isFinite(show.map.width) && show.map.width > 0
    && Number.isFinite(show.map.height) && show.map.height > 0;
}

function validSeat(value: unknown): value is Seat {
  const s = value as Seat;
  return !!s && isId(s.id) && isId(s.areaId) && typeof s.name === "string" && typeof s.areaName === "string"
    && Number.isFinite(s.x) && Number.isFinite(s.y) && isAmount(s.price)
    && typeof s.color === "string" && /^#[0-9a-f]{6}$/i.test(s.color) && Object.hasOwn(seatStates, s.state);
}

export async function getShowTime(id: string, signal: AbortSignal): Promise<ShowDetail> {
  const show = await requestJson("/api/show-times/" + encodeURIComponent(id), undefined, signal);
  if (!validDetail(show, id)) throw new Error("Dữ liệu suất diễn không hợp lệ.");
  return show;
}

export async function getSeats(id: string, signal: AbortSignal): Promise<SeatPlan> {
  const plan = await requestJson("/api/show-times/" + encodeURIComponent(id) + "/seats", undefined, signal);
  if (!validDetail(plan, id) || !("seats" in plan) || !Array.isArray(plan.seats)
    || !plan.seats.every(validSeat) || new Set(plan.seats.map(s => s.id)).size !== plan.seats.length) {
    throw new Error("Sơ đồ ghế không hợp lệ.");
  }
  return { ...plan, seats: plan.seats };
}
