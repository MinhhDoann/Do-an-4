import { requestJson } from "./client";
import { isAmount, isId, isTime } from "./showTimes";

export const orderLabels = {
  HELD: "Đang giữ ghế", REVIEW: "Chờ duyệt", PAID: "Đã thanh toán",
  EXPIRED: "Đã hết hạn", VOID: "Đã hủy", REJECTED: "Bị từ chối",
};

export interface Buyer { buyerName: string; email: string; phone: string }
export interface OrderInput extends Buyer { showTimeId: string; seatIds: string[] }
export interface Order extends Buyer {
  orderId: string; showTimeId: string; name: string; startAt: string; place: string; address: string;
  total: string; state: keyof typeof orderLabels; madeAt: string; holdUntil: string; serverTime: string;
  sentAt: string | null; checkedAt: string | null;
  seats: { id: string; name: string; areaName: string; price: string }[];
}

function readOrder(value: unknown): Order {
  const o = value as Order;
  if (!o || !isId(o.orderId) || !isId(o.showTimeId) || !isAmount(o.total)
    || ![o.buyerName, o.email, o.phone, o.name, o.place, o.address].every(v => typeof v === "string")
    || !Object.hasOwn(orderLabels, o.state) || ![o.startAt, o.madeAt, o.serverTime, o.holdUntil].every(isTime)
    || ![o.sentAt, o.checkedAt].every(value => value == null || isTime(value))
    || !Array.isArray(o.seats) || !o.seats.length || o.seats.length > 6
    || !o.seats.every(s => s && isId(s.id) && isAmount(s.price) && typeof s.name === "string" && typeof s.areaName === "string")
    || o.seats.reduce((sum, s) => sum + BigInt(s.price), 0n) !== BigInt(o.total)) {
    throw new Error("Không đọc được thông tin đơn.");
  }
  return o;
}

export async function createOrder(input: OrderInput) {
  return readOrder(await requestJson("/api/orders", input));
}
export async function changeOrder(id: string, action: "payment" | "void") {
  const order = readOrder(await requestJson("/api/orders/" + encodeURIComponent(id) + "/" + action, {}));
  if (order.orderId !== id) throw new Error("Mã đơn không khớp.");
  return order;
}
export async function getOrder(id: string, signal: AbortSignal) {
  const order = readOrder(await requestJson("/api/orders/" + encodeURIComponent(id), undefined, signal));
  if (order.orderId !== id) throw new Error("Mã đơn không khớp.");
  return order;
}
export async function getActiveOrder(signal?: AbortSignal) {
  const data = await requestJson("/api/orders/active", undefined, signal);
  if (!data || typeof data !== "object" || !("order" in data)) throw new Error("Không đọc được đơn hiện tại.");
  return data.order === null ? null : readOrder(data.order);
}
