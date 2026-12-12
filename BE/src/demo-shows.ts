import type { RowDataPacket } from "mysql2";
import { db } from "./db.ts";

// Optional, repeatable demo for the January presentation. No users or orders.
const connection = await db.getConnection();
const venue = "Lululola · Sân khấu minh họa";
async function insert(sql: string, values: (string | number)[]) {
  await connection.execute(sql, values);
  const [rows] = await connection.query<RowDataPacket[]>("SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id");
  return rows[0].id as string;
}

async function seed() {
  const [found] = await connection.execute<RowDataPacket[]>("SELECT Id FROM Places WHERE Name = ?", [venue]);
  if (found.length) {
    console.log("Đã có sân khấu minh họa. Không thêm dữ liệu trùng.");
    return;
  }
  const place = await insert("INSERT INTO Places (Name,Address) VALUES (?,?)", [venue, "Đà Lạt, Lâm Đồng"]);
  const map = await insert("INSERT INTO SeatMaps (PlaceId,Name,Width,Height) VALUES (?,?,800,450)", [place, "Sân khấu ngoài trời"]);
  const areas = [];
  for (const [index, [name, color]] of [["Hàng đầu", "#D56A36"], ["Trung tâm", "#277865"], ["Sườn đồi", "#5473B3"]].entries()) {
    const area = await insert("INSERT INTO Areas (SeatMapId,Name,Color) VALUES (?,?,?)", [map, name, color]);
    areas.push(area);
    for (let r = 0; r < 2; r++) {
      const row = index * 2 + r;
      for (let col = 0; col < 8; col++) {
        const x = 102 + col * 74 + (col >= 4 ? 78 : 0);
        const y = 48 + row * 69 + (Math.abs(col - 3.5) - 0.5) * 4;
        await insert("INSERT INTO Seats (SeatMapId,AreaId,Name,X,Y) VALUES (?,?,?,?,?)",
          [map, area, String.fromCharCode(65 + row) + (col + 1), x, y]);
      }
    }
  }
  const shows = [
    { name: "Hẹn nhau giữa đồi thông", info: "Một buổi chiều acoustic với guitar mộc và những bản tình ca về Đà Lạt.",
      image: "/images/acoustic.jpg", date: "2027-01-16 10:30:00", prices: [550000, 400000, 280000], blocked: "A1" },
    { name: "Đêm nghe phố lên đèn", info: "Piano, giọng hát và những câu chuyện của thành phố khi màn đêm buông xuống.",
      image: "/images/live.jpg", date: "2027-01-17 12:00:00", prices: [600000, 450000, 320000], blocked: "F8" },
  ];
  for (const show of shows) {
    const showId = await insert("INSERT INTO Shows (Name,Info,ImageUrl) VALUES (?,?,?)",
      [show.name, show.info + " Đây là suất minh họa cho đồ án.", show.image]);
    const time = await insert(`INSERT INTO ShowTimes (ShowId,SeatMapId,StartAt,EndAt)
      VALUES (?,?,?,DATE_ADD(?, INTERVAL 2 HOUR))`, [showId, map, show.date, show.date]);
    for (const [i, area] of areas.entries()) {
      await connection.execute("INSERT INTO SeatPrices (ShowTimeId,AreaId,SeatMapId,Price) VALUES (?,?,?,?)",
        [time, area, map, show.prices[i]]);
    }
    await connection.execute(`INSERT INTO ShowSeats (ShowTimeId,SeatId,SeatMapId,AreaId,State)
      SELECT ?,Id,SeatMapId,AreaId,IF(Name = ?, 'BLOCKED', 'AVAILABLE') FROM Seats WHERE SeatMapId = ?`,
      [time, show.blocked, map]);
    console.log(show.name, "/show-times/" + time);
  }
}

try {
  await connection.beginTransaction();
  await seed();
  await connection.commit();
} catch (error) {
  await connection.rollback();
  console.error("Không thêm được suất minh họa.", (error as { code?: string }).code);
  process.exitCode = 1;
} finally {
  connection.release();
  await db.end();
}
