import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { db } from "../db.ts";
import { ApiError } from "../middleware/error.ts";
import type { NewOrderInput } from "../types/order.ts";

interface OrderRow extends RowDataPacket {
  orderId: string; showTimeId: string; name: string; startAt: Date; place: string; address: string;
  buyerName: string; phone: string; email: string; state: string; total: string;
  madeAt: Date; holdUntil: Date; serverTime: Date;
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
           UTC_TIMESTAMP(3) AS serverTime, os.SeatId AS seatId,
           s.Name AS seatName, a.Name AS areaName, os.Price AS price
    FROM Orders o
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

function salesError(error: unknown) {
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
    default: return error;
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
