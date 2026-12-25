import { requestJson } from "./client";
import { isAmount, isId, isTime } from "./showTimes";
import type { Buyer } from "./orders";

export interface WaitingPayment extends Buyer {
  orderId: string; name: string; place: string; startAt: string;
  sentAt: string; dueAt: string; amount: string; total: string;
  seats: { name: string; areaName: string; price: string }[];
}

function isPayment(value: unknown): value is WaitingPayment {
  const item = value as WaitingPayment;
  return !!item && isId(item.orderId) && isAmount(item.total) && isAmount(item.amount)
    && [item.name, item.place, item.buyerName, item.email, item.phone].every(s => typeof s === "string")
    && [item.startAt, item.sentAt, item.dueAt].every(isTime)
    && Array.isArray(item.seats) && item.seats.length >= 1 && item.seats.length <= 6
    && item.seats.every(s => s && typeof s.name === "string" && typeof s.areaName === "string" && isAmount(s.price));
}

export async function getPayments(state: string, signal: AbortSignal) {
  const data = await requestJson("/api/admin/payments?state=" + encodeURIComponent(state), undefined, signal);
  if (!data || typeof data !== "object" || !("payments" in data) || !Array.isArray(data.payments)
    || !data.payments.every(isPayment) || !("serverTime" in data) || !isTime(data.serverTime)) {
    throw new Error("Danh sách thanh toán không hợp lệ.");
  }
  return { payments: data.payments, serverTime: data.serverTime };
}

export async function reviewPayment(orderId: string, approve: boolean, note: string) {
  const data = await requestJson("/api/admin/orders/" + encodeURIComponent(orderId) + "/payment-check",
    { approve, note: note.trim() });
  if (!data || typeof data !== "object" || !("orderId" in data) || data.orderId !== orderId
    || !("state" in data) || data.state !== (approve ? "PAID" : "REJECTED")) {
    throw new Error("Không xác nhận được kết quả duyệt.");
  }
}
