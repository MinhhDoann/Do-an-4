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
  for (const name of ["ClearHolds", "NewOrder", "SendPayment", "VoidOrder", "CheckPayment", "ExpireOrders", "SeedDemo"]) {
    const start = sql.indexOf("CREATE PROCEDURE " + name + "(");
    await db.query(sql.slice(start, sql.indexOf("END$$", start) + 3));
  }
  await db.query("CALL SeedDemo()");
  // Only test fixture users in this temporary database. No password login with a fake hash.
  await db.query("UPDATE Users SET Enabled=1, PasswordHash=? WHERE Id IN (1,2,3)", [
    await (await import("../src/services/password.service.ts")).hashPassword(randomUUID()),
  ]);
  const { sessions } = await import("../src/services/session.service.ts");
  const { showRoutes } = await import("../src/routes/show.routes.ts");
  const { orderRoutes } = await import("../src/routes/order.routes.ts");
  const { adminRoutes } = await import("../src/routes/admin.routes.ts");
  const { startHoldJob } = await import("../src/jobs/hold.job.ts");
  const { errorHandler } = await import("../src/middleware/error.ts");
  const app = express();
  app.use(express.json());
  app.use("/api/show-times", showRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/admin", adminRoutes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); });
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/api/";
  const cookies = ["", ...["1", "2", "3"].map(id => "lululola_session=" + sessions.create(id))];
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
    for (const user of [1, 2]) {
      const active = (await request("orders/active", user)).data.order;
      await db.execute("CALL VoidOrder(?, ?)", [user, active.orderId]);
    }
  });

  async function hold(user: number, ...seatIds: number[]) {
    const result = await request("orders", user, { ...input, seatIds });
    assert.equal(result.status, 201);
    return result.data.orderId as string;
  }
  async function backdateHold(id: string) {
    await db.execute(`UPDATE Orders SET MadeAt=UTC_TIMESTAMP(3)-INTERVAL 16 MINUTE,
      HoldUntil=UTC_TIMESTAMP(3)-INTERVAL 1 MINUTE WHERE Id=?`, [id]);
  }
  async function snapshot(id: string) {
    const [rows] = await db.execute<RowDataPacket[]>(`
      SELECT o.State AS status, o.MailState AS mail, o.Active AS active, p.State AS payment,
        p.CheckBy AS reviewer, p.CheckAt AS checked, p.Note AS note, ss.State AS seat, ss.OrderId AS holder
      FROM Orders o JOIN OrderSeats os ON os.OrderId=o.Id
      JOIN ShowSeats ss ON ss.SeatId=os.SeatId AND ss.ShowTimeId=o.ShowTimeId
      LEFT JOIN Payments p ON p.OrderId=o.Id WHERE o.Id=?`, [id]);
    return rows;
  }
  await t.test("only the buyer can cancel or report, and expired reports are blocked", async () => {
    const id = await hold(1, 1);
    for (const action of ["void", "payment"]) {
      const path = "orders/" + id + "/" + action;
      assert.equal((await request(path, 0, {})).status, 401);
      assert.equal((await request(path, 2, { userId: "1" })).status, 404);
      assert.equal((await request(path, 1, {}, false)).status, 403);
    }
    assert.equal((await request("orders/" + id + "/void", 1, {})).data.state, "VOID");
    const [row] = await snapshot(id);
    assert.deepEqual([row.seat, row.holder, row.payment], ["AVAILABLE", null, null]);
    const late = await hold(1, 1);
    await backdateHold(late);
    assert.equal((await request("orders/" + late + "/payment", 1, {})).status, 409);
    assert.equal((await request("orders/" + late + "/void", 1, {})).data.state, "EXPIRED");
  });

  const queue = "admin/payments?state=WAIT";
  await t.test("report once, preserve REVIEW beyond 24h, require admin and record approval", async () => {
    const id = await hold(1, 1, 2);
    const path = "orders/" + id;
    const check = "admin/" + path + "/payment-check";
    const approve = { approve: true, note: "  Đã đối chiếu  ", adminId: "1" };
    const reports = await Promise.all([1, 2].map(() => request(path + "/payment", 1, { amount: "1" })));
    assert.ok(reports.every(r => r.status === 200 && r.data.state === "REVIEW" && r.data.sentAt));
    assert.equal((await request(path + "/void", 1, {})).status, 409);
    assert.ok((await snapshot(id)).every(r => r.seat === "REVIEW" && r.payment === "WAIT"));
    await backdateHold(id);
    await db.execute("UPDATE Payments SET SentAt=UTC_TIMESTAMP(3)-INTERVAL 25 HOUR WHERE OrderId=?", [id]);
    const job = startHoldJob();
    await job.first;
    job.stop();
    for (const user of [0, 1]) {
      const code = user ? 403 : 401;
      assert.equal((await request(queue, user)).status, code);
      assert.equal((await request(check, user, approve)).status, code);
    }
    const { payments, serverTime } = (await request(queue, 3)).data;
    assert.equal(payments.length, 1);
    const [item] = payments;
    assert.equal(item.orderId, id);
    assert.equal(item.seats.length, 2);
    assert.equal(item.amount, item.total);
    assert.equal(Date.parse(item.dueAt) - Date.parse(item.sentAt), 86400000);
    assert.ok(Date.parse(item.dueAt) < Date.parse(serverTime));
    assert.equal((await request(check, 3, approve, false)).status, 403);
    for (const body of [{ approve: "false" }, { approve: 1 }, { approve: true, note: "x".repeat(501) }]) {
      assert.equal((await request(check, 3, body)).status, 400);
    }
    assert.equal((await request(check, 3, approve)).data.state, "PAID");
    assert.equal((await request(check, 3, { approve: true })).status, 200);
    assert.equal((await request(check, 3, { approve: false })).status, 409);
    assert.equal((await request(path + "/payment", 1, {})).data.state, "PAID");
    assert.deepEqual((await request(queue, 3)).data.payments, []);
    const rows = await snapshot(id);
    assert.equal(rows.length, 2);
    for (const r of rows) {
      assert.deepEqual([r.status, r.mail, r.payment, r.seat, r.reviewer, r.note],
        ["PAID", "WAIT", "OK", "SOLD", "3", "Đã đối chiếu"]);
      assert.ok(r.checked);
    }
  });

  await t.test("rejection releases seats, scheduled expiry preserves old seats and paid orders", async () => {
    const id = await hold(1, 3);
    await request("orders/" + id + "/payment", 1, {});
    const result = await request("admin/orders/" + id + "/payment-check", 3, { approve: false, note: "Sai số tiền" });
    assert.equal(result.data.state, "REJECTED");
    const [row] = await snapshot(id);
    assert.deepEqual([row.payment, row.seat, row.holder, row.reviewer, row.mail, row.note],
      ["NO", "AVAILABLE", null, "3", "NONE", "Sai số tiền"]);
    const old = await hold(1, 3);
    await backdateHold(old);
    const current = await hold(2, 4);
    // NewOrder also clears stale holds, so age this one after the final request.
    await backdateHold(current);
    const job = startHoldJob();
    await job.first;
    job.stop();
    for (const expired of [old, current]) {
      const [r] = await snapshot(expired);
      assert.deepEqual([r.status, r.active, r.seat, r.holder], ["EXPIRED", 0, "AVAILABLE", null]);
    }
    const next = await hold(1, 4);
    assert.equal((await snapshot(current))[0].holder, next);
    const [sold] = await db.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM ShowSeats WHERE State='SOLD'");
    assert.equal(Number(sold[0].n), 2);
  });
});
