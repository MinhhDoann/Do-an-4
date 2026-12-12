import type { RowDataPacket } from "mysql2";
import { db } from "../db.ts";
import { ApiError } from "../middleware/error.ts";

interface ShowRow extends RowDataPacket {
  id: string; showId: string; name: string; info: string | null; image: string | null;
  startAt: Date; endAt: Date; place: string; address: string; price: string | null;
  state: "OPEN" | "CLOSED"; serverTime: Date; bookingClosesAt: Date;
  mapId: string; mapName: string; width: string; height: string;
}

interface SeatRow extends RowDataPacket {
  id: string; name: string; areaId: string; areaName: string; color: string;
  x: string; y: string; price: string; state: "AVAILABLE" | "HELD" | "REVIEW" | "SOLD" | "BLOCKED";
}

export async function getShowTime(id: string) {
  const [rows] = await db.execute<ShowRow[]>(`
    SELECT t.Id AS id, t.ShowId AS showId, h.Name AS name, h.Info AS info, h.ImageUrl AS image,
           t.StartAt AS startAt, t.EndAt AS endAt, t.State AS state,
           UTC_TIMESTAMP(3) AS serverTime, DATE_SUB(t.StartAt, INTERVAL 2 HOUR) AS bookingClosesAt,
           p.Name AS place, p.Address AS address, m.Id AS mapId, m.Name AS mapName,
           m.Width AS width, m.Height AS height,
           (SELECT MIN(Price) FROM SeatPrices WHERE ShowTimeId = t.Id) AS price
    FROM ShowTimes t
    JOIN Shows h ON h.Id = t.ShowId AND h.Enabled = 1
    JOIN SeatMaps m ON m.Id = t.SeatMapId
    JOIN Places p ON p.Id = m.PlaceId AND p.Enabled = 1
    WHERE t.Id = CAST(? AS SIGNED)`, [id]);
  if (!rows.length) throw new ApiError(404, "SHOW_NOT_FOUND", "Không tìm thấy suất diễn này.");
  const { mapId, mapName, width, height, ...show } = rows[0];
  return {
    ...show,
    canBook: show.state === "OPEN" && show.serverTime < show.bookingClosesAt,
    map: { id: mapId, name: mapName, width: Number(width), height: Number(height) },
  };
}

export async function getShowSeats(id: string) {
  const show = await getShowTime(id);
  // NewOrder clears expired holds under the sales lock before deciding availability.
  const [rows] = await db.execute<SeatRow[]>(`
    SELECT s.Id AS id, s.Name AS name, s.X AS x, s.Y AS y,
           a.Id AS areaId, a.Name AS areaName, a.Color AS color, sp.Price AS price,
           CASE WHEN ss.State = 'HELD' AND o.State = 'HELD' AND o.HoldUntil <= UTC_TIMESTAMP(3)
                THEN 'AVAILABLE' ELSE ss.State END AS state
    FROM ShowSeats ss
    JOIN Seats s ON s.Id = ss.SeatId AND s.SeatMapId = ss.SeatMapId
    JOIN Areas a ON a.Id = ss.AreaId AND a.SeatMapId = ss.SeatMapId
    JOIN SeatPrices sp ON sp.ShowTimeId = ss.ShowTimeId AND sp.AreaId = ss.AreaId
    LEFT JOIN Orders o ON o.Id = ss.OrderId
    WHERE ss.ShowTimeId = CAST(? AS SIGNED) AND ss.SeatMapId = CAST(? AS SIGNED)
    ORDER BY s.Y, s.X, s.Id`, [id, show.map.id]);
  return { ...show, seats: rows.map(row => ({ ...row, x: Number(row.x), y: Number(row.y) })) };
}
