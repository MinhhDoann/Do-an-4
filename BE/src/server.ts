import express from "express";
import type { RowDataPacket } from "mysql2";
import { apiPort, checkDb, db, dbError } from "./db.ts";
import { authRoutes } from "./routes/auth.routes.ts";
import { showRoutes } from "./routes/show.routes.ts";
import { orderRoutes } from "./routes/order.routes.ts";
import { adminRoutes } from "./routes/admin.routes.ts";
import { startHoldJob } from "./jobs/hold.job.ts";
import { errorHandler } from "./middleware/error.ts";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
app.use("/api/auth", authRoutes);
app.use("/api/show-times", showRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api/health/db", async (_req, res) => {
  try {
    res.json({ connected: true, ...await checkDb() });
  } catch (error) {
    console.error(dbError(error));
    res.status(503).json({ connected: false, message: "Database is not ready." });
  }
});

interface ShowRow extends RowDataPacket {
  id: string; showId: string; name: string; info: string | null;
  image: string | null; startAt: Date; endAt: Date;
  place: string; address: string; price: string | null;
}

app.get("/api/shows", async (_req, res) => {
  try {
    const [rows] = await db.execute<ShowRow[]>(`
      SELECT t.Id AS id, s.Id AS showId, s.Name AS name,
             s.Info AS info, s.ImageUrl AS image,
             t.StartAt AS startAt, t.EndAt AS endAt,
             p.Name AS place, p.Address AS address, prices.price
      FROM ShowTimes t
      JOIN Shows s ON s.Id = t.ShowId
      JOIN SeatMaps m ON m.Id = t.SeatMapId
      JOIN Places p ON p.Id = m.PlaceId
      LEFT JOIN (
        SELECT ShowTimeId, MIN(Price) AS price
        FROM SeatPrices GROUP BY ShowTimeId
      ) prices ON prices.ShowTimeId = t.Id
      WHERE s.Enabled = 1 AND p.Enabled = 1 AND t.State = 'OPEN'
        AND t.StartAt > UTC_TIMESTAMP(3)
      ORDER BY t.StartAt, t.Id
      LIMIT 100
    `);
    res.json(rows);
  } catch (error) {
    console.error(dbError(error));
    res.status(503).json({ message: "Cannot load shows." });
  }
});

app.use((_req, res) => {
  res.status(404).json({ message: "Page not found." });
});
app.use(errorHandler);

try {
  const result = await checkDb();
  console.log(`Connected: ${result.name}. Tables: ${result.tableCount}.`);
  let job: ReturnType<typeof startHoldJob> | undefined;
  const server = app.listen(apiPort, "127.0.0.1", () => {
    job = startHoldJob();
    console.log(`API: http://127.0.0.1:${apiPort}/api/health/db`);
  });
  server.on("error", async () => {
    console.error("Cannot start API. Check PORT in BE/.env.");
    await db.end();
    process.exitCode = 1;
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      job?.stop();
      server.close(() => { void db.end(); });
    });
  }
} catch (error) {
  console.error(dbError(error));
  await db.end();
  process.exitCode = 1;
}
