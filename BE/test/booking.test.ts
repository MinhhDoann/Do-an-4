import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

// Isolate ALL sales mutations, including NewOrder's cleanup of expired holds.
test("HTTP booking with real procedures in a disposable MySQL schema", async t => {
  const schema = "lululola_test_" + randomUUID().replaceAll("-", "");
  const host = process.env.DB_HOST || "127.0.0.1";
  assert.ok(["127.0.0.1", "localhost", "::1"].includes(host), "Use local MySQL for booking tests");
  const admin = await mysql.createConnection({
    host, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD, allowPublicKeyRetrieval: true,
  });
  try {
    await admin.query("CREATE DATABASE ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci", [schema]);
  } catch (error) {
    await admin.end();
    throw error;
  }
  t.after(async () => {
    try {
      assert.match(schema, /^lululola_test_[a-f0-9]{32}$/);
      await admin.query("DROP DATABASE ??", [schema]);
    } finally { await admin.end(); }
  });
  process.env.DB_NAME = schema;
  const { db } = await import("../src/db.ts");
  t.after(async () => { await db.end(); });
  const sql = await readFile(new URL("../../SQL/Lululola.sql", import.meta.url), "utf8");
  const tables = sql.slice(sql.indexOf("CREATE TABLE"), sql.indexOf("DELIMITER $$")).replace(/^--.*$/gm, "");
  for (const query of tables.split(";").filter(s => s.trim())) await db.query(query);
  for (const name of ["ClearHolds", "NewOrder", "SeedDemo"]) {
    const start = sql.indexOf("CREATE PROCEDURE " + name + "(");
    await db.query(sql.slice(start, sql.indexOf("END$$", start) + 3));
  }
  await db.query("CALL SeedDemo()");
  // Only test fixture users in this temporary database. No password login with a fake hash.
  await db.query("UPDATE Users SET Enabled=1, PasswordHash=? WHERE Id IN (1,2)", [
    await (await import("../src/services/password.service.ts")).hashPassword(randomUUID()),
  ]);
  const { sessions } = await import("../src/services/session.service.ts");
  const { showRoutes } = await import("../src/routes/show.routes.ts");
  const { orderRoutes } = await import("../src/routes/order.routes.ts");
  const { errorHandler } = await import("../src/middleware/error.ts");
  const app = express();
  app.use(express.json());
  app.use("/api/show-times", showRoutes);
  app.use("/api/orders", orderRoutes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); });
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/api/";
  const cookies = ["", ...["1", "2"].map(id => "lululola_session=" + sessions.create(id))];
  async function request(path: string, user = 0, body?: object, csrf = true) {
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: { Cookie: cookies[user], "Content-Type": "application/json",
        ...(csrf ? { "X-CSRF-Protection": "1" } : {}) },
    });
    return { status: res.status, data: await res.json() };
  }
  const input = { showTimeId: "1", seatIds: ["1"], buyerName: "Người mua",
    email: "Buyer@Example.invalid", phone: "0901234567", userId: "99", total: "1", state: "PAID" };

  await t.test("separate prices, layouts, cutoff and disabled shows", async () => {
    const open = (await request("show-times/1/seats")).data;
    const soon = (await request("show-times/2/seats")).data;
    assert.equal(open.canBook, true);
    assert.equal(soon.canBook, false);
    assert.equal(open.map.width, 800);
    assert.equal(open.seats[0].x, 150);
    assert.equal(open.seats.length, 8);
    assert.equal(open.seats[0].price, "500000");
    assert.equal(soon.seats[0].price, "450000");
    assert.equal((await request("orders", 1, { ...input, showTimeId: 2 })).data.code, "BOOKING_CLOSED");
    assert.equal((await request("show-times/9223372036854775808")).status, 400);
    assert.equal((await request("show-times/99")).status, 404);
    await db.query("UPDATE ShowTimes SET State='CLOSED' WHERE Id=1");
    assert.equal((await request("show-times/1")).data.canBook, false);
    await db.query("UPDATE ShowTimes SET State='OPEN' WHERE Id=1");
    await db.query("UPDATE Places SET Enabled=0 WHERE Id=1");
    assert.equal((await request("show-times/1/seats")).status, 404);
    await db.query("UPDATE Places SET Enabled=1 WHERE Id=1");
  });

  await t.test("anonymous, CSRF, buyer validation, seat count and availability", async () => {
    assert.equal((await request("orders", 0, input)).status, 401);
    assert.equal((await request("orders", 1, input, false)).status, 403);
    for (const changes of [{ seatIds: [] }, { seatIds: [1, "1"] }, { seatIds: [1,2,3,4,5,6,7] },
      { seatIds: [null] }, { seatIds: ["01"] }, { showTimeId: "1x" }, { phone: "bad" },
      { buyerName: " " }, { email: "bad" }]) {
      assert.equal((await request("orders", 1, { ...input, ...changes })).status, 400);
    }
    await db.query("UPDATE ShowSeats SET State='BLOCKED' WHERE ShowTimeId=1 AND SeatId=8");
    for (const seatIds of [[1,8], [999]]) {
      assert.equal((await request("orders", 1, { ...input, seatIds })).data.code, "SEAT_UNAVAILABLE");
    }
  });

  await t.test("two sessions contend for one seat, only the owner sees the order", async () => {
    const results = await Promise.all([1, 2].map(user => request("orders", user, input)));
    assert.deepEqual(results.map(r => r.status).sort(), [201,409]);
    const winner = results.findIndex(r => r.status === 201) + 1;
    const loser = 3 - winner;
    const order = results[winner - 1].data;
    assert.equal(results[loser - 1].data.code, "SEAT_UNAVAILABLE");
    assert.equal(order.total, "500000");
    assert.equal(order.state, "HELD");
    assert.equal(order.email, "buyer@example.invalid");
    assert.equal(Date.parse(order.holdUntil) - Date.parse(order.madeAt), 900000);
    assert.equal((await request("orders/" + order.orderId, loser)).status, 404);
    assert.equal((await request("orders/" + order.orderId)).status, 401);
    assert.equal((await request("orders/active", winner)).data.order.orderId, order.orderId);
    assert.equal((await request("orders/active", loser)).data.order, null);
    assert.equal((await request("orders", winner, { ...input, seatIds: [2] })).data.code, "ACTIVE_ORDER");
    const held = (await request("show-times/1/seats")).data.seats[0];
    assert.equal(held.state, "HELD");
    assert.equal((await request("show-times/2/seats")).data.seats[0].state, "AVAILABLE");
    for (const key of ["orderId", "userId", "email", "phone", "buyerName"]) assert.ok(!(key in held));
    const six = await request("orders", loser, { ...input, seatIds: [2,3,4,5,6,7] });
    assert.equal(six.status, 201);
    assert.equal(six.data.seats.length, 6);
    assert.equal(six.data.total, "2400000");
    await db.query("UPDATE SeatPrices SET Price=123000 WHERE ShowTimeId=1");
    assert.equal((await request("orders/" + order.orderId, winner)).data.seats[0].price, "500000");
    await db.execute(`UPDATE Orders SET MadeAt=UTC_TIMESTAMP(3)-INTERVAL 16 MINUTE,
      HoldUntil=UTC_TIMESTAMP(3)-INTERVAL 1 MINUTE WHERE Id=?`, [order.orderId]);
    assert.equal((await request("orders/" + order.orderId, winner)).data.state, "EXPIRED");
    assert.equal((await request("show-times/1/seats")).data.seats[0].state, "AVAILABLE");
    assert.equal((await request("orders", winner, input)).data.total, "123000");
    const [rows] = await db.execute<RowDataPacket[]>("SELECT State,Active FROM Orders WHERE Id=?", [order.orderId]);
    assert.equal(rows[0].State, "EXPIRED");
    assert.equal(rows[0].Active, 0);
  });
});
