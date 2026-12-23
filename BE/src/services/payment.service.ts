import type { RowDataPacket } from "mysql2";
import { db } from "../db.ts";
import { salesError } from "./order.service.ts";

interface WaitingRow extends RowDataPacket {
  orderId: string; buyerName: string; phone: string; email: string; name: string;
  startAt: Date; place: string; total: string; amount: string; sentAt: Date; dueAt: Date;
  seatName: string; areaName: string; price: string;
}

export async function waitingPayments() {
  // Read seats and prices together to avoid a separate query per order.
  const [rows] = await db.query<WaitingRow[]>(`
    SELECT p.OrderId AS orderId, p.Amount AS amount, p.SentAt AS sentAt,
           DATE_ADD(p.SentAt, INTERVAL 24 HOUR) AS dueAt,
           o.BuyerName AS buyerName, o.Phone AS phone, o.Email AS email, o.Total AS total,
           sh.Name AS name, t.StartAt AS startAt, v.Name AS place,
           s.Name AS seatName, a.Name AS areaName, os.Price AS price
    FROM Payments p
    JOIN Orders o ON o.Id=p.OrderId
    JOIN ShowTimes t ON t.Id=o.ShowTimeId
    JOIN Shows sh ON sh.Id=t.ShowId
    JOIN SeatMaps m ON m.Id=t.SeatMapId
    JOIN Places v ON v.Id=m.PlaceId
    JOIN OrderSeats os ON os.OrderId=o.Id AND os.ShowTimeId=t.Id
    JOIN Seats s ON s.Id=os.SeatId
    JOIN Areas a ON a.Id=s.AreaId
    WHERE p.State='WAIT' AND o.State='REVIEW'
    ORDER BY p.SentAt, p.OrderId, os.Slot`);
  type Seat = { name: string; areaName: string; price: string };
  const items = [];
  for (const { seatName, areaName, price, ...payment } of rows) {
    const last = items[items.length - 1];
    const seat: Seat = { name: seatName, areaName, price };
    if (last?.orderId === payment.orderId) last.seats.push(seat);
    else items.push({ ...payment, seats: [seat] });
  }
  return items;
}

export async function checkPayment(adminId: string, orderId: string, approve: boolean, note: string | null) {
  try {
    await db.execute("CALL CheckPayment(?, ?, ?, ?)", [adminId, orderId, approve ? 1 : 0, note]);
  } catch (error) {
    throw salesError(error);
  }
}
