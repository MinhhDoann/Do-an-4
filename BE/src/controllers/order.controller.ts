import type { RequestHandler } from "express";
import { ApiError } from "../middleware/error.ts";
import { createOrder, readOrder, updateBuyerOrder } from "../services/order.service.ts";
import type { NewOrderInput } from "../types/order.ts";
import { readId } from "./id.ts";

function buyerField(value: unknown, limit: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || [...text].length > limit || /[\x00-\x1f\x7f]/.test(text)) {
    throw new ApiError(400, "INVALID_BUYER", "Vui lòng kiểm tra họ tên, số điện thoại và email.");
  }
  return text;
}

function orderInput(body: Partial<NewOrderInput> | undefined): NewOrderInput {
  if (!Array.isArray(body?.seatIds) || body.seatIds.length < 1 || body.seatIds.length > 6) {
    throw new ApiError(400, "INVALID_SEATS", "Mỗi đơn cần từ 1 đến 6 ghế.");
  }
  const seatIds = body.seatIds.map(readId);
  if (new Set(seatIds).size !== seatIds.length) {
    throw new ApiError(400, "INVALID_SEATS", "Không thể chọn trùng ghế.");
  }
  const buyerName = buyerField(body.buyerName, 100);
  const phone = buyerField(body.phone, 20);
  const email = buyerField(body.email, 254).toLowerCase();
  if (!/^\+?[0-9 ()-]+$/.test(phone) || !/^\d{6,15}$/.test(phone.replace(/\D/g, ""))) {
    throw new ApiError(400, "INVALID_PHONE", "Số điện thoại cần từ 6 đến 15 chữ số.");
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    throw new ApiError(400, "INVALID_EMAIL", "Vui lòng nhập email hợp lệ.");
  }
  return { showTimeId: readId(body.showTimeId), seatIds, buyerName, phone, email };
}

export const create: RequestHandler = async (req, res) => {
  const order = await createOrder(req.authUser!.id, orderInput(req.body));
  res.status(201).json(order);
};

export const detail: RequestHandler = async (req, res) => {
  res.json(await readOrder(req.authUser!.id, readId(req.params.id)));
};

export const active: RequestHandler = async (req, res) => {
  res.json({ order: await readOrder(req.authUser!.id) });
};

export function buyerAction(action: "payment" | "void"): RequestHandler {
  return async (req, res) => {
    res.json(await updateBuyerOrder(req.authUser!.id, readId(req.params.id), action));
  };
}
