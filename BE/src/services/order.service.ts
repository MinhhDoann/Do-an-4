import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { db } from "../db.ts";
import { ApiError } from "../middleware/error.ts";
import type { NewOrderInput } from "../types/order.ts";

interface OrderRow extends RowDataPacket {
  orderId: string; showTimeId: string; name: string; startAt: Date; place: string; address: string;
  buyerName: string; phone: string; email: string; state: string; total: string;
  madeAt: Date; holdUntil: Date; serverTime: Date; sentAt: Date | null; checkedAt: Date | null;
  seatId: string; seatName: string; areaName: string; price: string;
}

// One query keeps the order, saved prices and server time consistent.
// An omitted ID is used only to recover the caller's own active order.
export async function readOrder(userId: string, orderId?: string, source: Pool | PoolConnection = db) {
  const [rows] = await source.execute<OrderRow[]>(`
    SELECT o.Id AS orderId, o.ShowTimeId AS showTimeId, h.Name AS name,
           t.StartAt AS startAt, p.Name AS place, p.Address AS address,
           o.BuyerName AS buyerName, o.Phone AS phone, o.Email AS email,
           CASE WHEN o.State='HELD' AND o.HoldUntil <= UTC_TIMESTAMP(3)
                THEN 'EXPIRED' ELSE o.State END AS state,
           o.Total AS total, o.MadeAt AS madeAt, o.HoldUntil AS holdUntil,
           pay.SentAt AS sentAt, pay.CheckAt AS checkedAt,
           UTC_TIMESTAMP(3) AS serverTime, os.SeatId AS seatId,
           s.Name AS seatName, a.Name AS areaName, os.Price AS price
    FROM Orders o
    LEFT JOIN Payments pay ON pay.OrderId=o.Id
    JOIN ShowTimes t ON t.Id=o.ShowTimeId
    JOIN Shows h ON h.Id=t.ShowId
    JOIN SeatMaps m ON m.Id=t.SeatMapId
    JOIN Places p ON p.Id=m.PlaceId
    JOIN OrderSeats os ON os.OrderId=o.Id AND os.ShowTimeId=t.Id
    JOIN Seats s ON s.Id=os.SeatId
    JOIN Areas a ON a.Id=s.AreaId
    WHERE o.UserId=CAST(? AS SIGNED) AND ${orderId ? "o.Id=CAST(? AS SIGNED)" :
      "o.Active=1 AND (o.State='REVIEW' OR o.HoldUntil > UTC_TIMESTAMP(3))"}
    ORDER BY os.Slot`, orderId ? [userId, orderId] : [userId]);
  if (!rows.length) {
    if (!orderId) return null;
    throw new ApiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn của bạn.");
  }
  const { seatId, seatName, areaName, price, ...order } = rows[0];
  return { ...order, seats: rows.map(row => ({
    id: row.seatId, name: row.seatName, areaName: row.areaName, price: row.price,
  })) };
}

export function salesError(error: unknown) {
  const errno = typeof error === "object" && error && "errno" in error ? error.errno : null;
  switch (errno) {
    case 50100: return new ApiError(503, "SALES_BUSY", "Hệ thống đang bận. Bạn thử lại sau ít phút nhé.");
    case 50101: return new ApiError(401, "AUTH_REQUIRED", "Vui lòng đăng nhập lại.");
    case 50102: return new ApiError(409, "ACTIVE_ORDER", "Bạn đang có một đơn giữ ghế hoặc chờ duyệt.");
    case 50103: return new ApiError(409, "BOOKING_CLOSED", "Suất diễn đã ngừng nhận đơn mới.");
    case 50104: return new ApiError(400, "INVALID_BUYER", "Vui lòng kiểm tra thông tin người mua.");
    case 50105: return new ApiError(400, "INVALID_SEATS", "Vui lòng chọn từ 1 đến 6 ghế khác nhau.");
    case 50106:
    case 50107: return new ApiError(409, "SEAT_UNAVAILABLE", "Có ghế vừa hết chỗ. Vui lòng kiểm tra lại lựa chọn.");
    case 50108: return new ApiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn của bạn.");
    case 50109: return new ApiError(409, "HOLD_ENDED", "Đơn không còn giữ ghế. Vui lòng kiểm tra trạng thái đơn.");
    case 50110:
    case 50111:
    case 50115: return new ApiError(409, "ORDER_MISMATCH", "Ghế hoặc số tiền không khớp với đơn. Vui lòng liên hệ quản trị viên.");
    case 50112: return new ApiError(400, "INVALID_DECISION", "Vui lòng chọn chấp nhận hoặc từ chối.");
    case 50113: return new ApiError(403, "ADMIN_REQUIRED", "Bạn không có quyền duyệt thanh toán.");
    case 50114: return new ApiError(409, "NOT_WAITING", "Đơn không còn chờ duyệt hoặc số tiền không khớp.");
    case 50116: return new ApiError(401, "AUTH_REQUIRED", "Vui lòng đăng nhập lại.");
    case 50117: return new ApiError(409, "NOT_HELD", "Chỉ có thể hủy đơn đang giữ ghế.");
    default: return error;
  }
}

export async function updateBuyerOrder(userId: string, orderId: string, action: "payment" | "void") {
  // Return the same 404 for a missing order and someone else's order.
  // Both procedures recheck ownership and state under the sales lock.
  if (action === "void") await readOrder(userId, orderId);
  try {
    const sql = action === "payment" ? "CALL SendPayment(?, ?)" : "CALL VoidOrder(?, ?)";
    await db.execute(sql, [userId, orderId]);
    return await readOrder(userId, orderId);
  } catch (error) {
    throw salesError(error);
  }
}

export async function createOrder(userId: string, input: NewOrderInput) {
  const connection = await db.getConnection();
  try {
    const slots = Array.from({ length: 6 }, (_, i) => input.seatIds[i] ?? null);
    // The procedure owns the transaction. @OrderId belongs to this connection only.
    await connection.execute("CALL NewOrder(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @OrderId)",
      [userId, input.showTimeId, input.buyerName, input.phone, input.email, ...slots]);
    const [rows] = await connection.query<RowDataPacket[]>("SELECT CAST(@OrderId AS CHAR) AS id");
    if (!rows[0]?.id) throw new Error("Missing order ID");
    return await readOrder(userId, rows[0].id, connection);
  } catch (error) {
    throw salesError(error);
  } finally {
    connection.release();
  }
}
