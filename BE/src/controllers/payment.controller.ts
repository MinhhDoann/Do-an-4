import type { RequestHandler } from "express";
import { ApiError } from "../middleware/error.ts";
import { checkPayment, waitingPayments } from "../services/payment.service.ts";
import { readId } from "./id.ts";

export const listWaiting: RequestHandler = async (req, res) => {
  if (req.query.state !== undefined && req.query.state !== "WAIT") {
    throw new ApiError(400, "INVALID_STATE", "Danh sách này chỉ hiển thị thanh toán chờ duyệt.");
  }
  res.json({ payments: await waitingPayments(), serverTime: new Date() });
};

export const reviewPayment: RequestHandler = async (req, res) => {
  const { approve, note } = req.body ?? {};
  if (typeof approve !== "boolean") {
    throw new ApiError(400, "INVALID_DECISION", "Vui lòng chọn chấp nhận hoặc từ chối.");
  }
  if (note != null && (typeof note !== "string" || [...note].length > 500 || note.includes("\0"))) {
    throw new ApiError(400, "INVALID_NOTE", "Ghi chú cần là văn bản có tối đa 500 ký tự.");
  }
  const orderId = readId(req.params.id);
  await checkPayment(req.authUser!.id, orderId, approve, note?.trim() || null);
  res.json({ orderId, state: approve ? "PAID" : "REJECTED" });
};
