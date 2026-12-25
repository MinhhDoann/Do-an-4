import type { Seat } from "../api/showTimes";
import { money, dateFormat, timeFormat } from "./format";

export function when(value: string) {
  const date = new Date(value);
  return timeFormat.format(date) + " · " + dateFormat.format(date);
}

export function price(value: string) {
  return money.format(BigInt(value));
}

export function availableSelection(seats: Seat[], ids: string[]) {
  return seats.filter(s => s.state === "AVAILABLE" && ids.includes(s.id)).slice(0, 6);
}

export function toggleSeat(ids: string[], seat: Seat) {
  if (seat.state !== "AVAILABLE") return ids;
  if (ids.includes(seat.id)) return ids.filter(id => id !== seat.id);
  return ids.length < 6 ? [...ids, seat.id] : ids;
}

export function seatTotal(seats: Seat[]) {
  return seats.reduce((sum, s) => sum + BigInt(s.price), 0n).toString();
}

// Only allow internal booking pages as return destinations after authentication.
export function returnPath(value: unknown) {
  if (value === "/admin/payments") return value;
  return typeof value === "string" && /^\/(show-times\/[1-9]\d*\/seats|orders\/[1-9]\d*)$/.test(value)
    ? value : "/";
}
