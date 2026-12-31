import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import type { RowDataPacket } from "mysql2";
import { db } from "../src/db.ts";
import { authRoutes } from "../src/routes/auth.routes.ts";
import { requireAuth } from "../src/middleware/auth.ts";
import { requireAdmin } from "../src/middleware/admin.ts";
import { createAuthRateLimit } from "../src/middleware/auth-security.ts";
import { errorHandler } from "../src/middleware/error.ts";
import { SessionStore } from "../src/services/session.service.ts";
import { verifyPassword } from "../src/services/password.service.ts";

test("authentication over HTTP and real MySQL (only temporary test users)", async (t) => {
  const email = `auth-test-${randomUUID()}@example.invalid`;
  const password = randomUUID().slice(0, 8);
  const fakeEmail = `auth-test-${randomUUID()}@example.invalid`;
  const app = express();
  app.use(express.json({ limit: "16kb" }));
  app.use("/api/auth", authRoutes);
  // Check the real admin middleware without touching payment records.
  app.get("/admin-probe", requireAuth, requireAdmin, (req, res) => res.json({ user: req.authUser }));
  app.get("/limited", createAuthRateLimit(2), (_req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  let cookie = "";

  async function request(path: string, body?: unknown, session = "") {
    return fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1", ...(session ? { Cookie: session } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }
  t.after(async () => {
    // Exact unique addresses only; existing accounts and orders are never changed.
    try { await db.execute("DELETE FROM Users WHERE Email IN (?, ?)", [email, fakeEmail]); }
    finally { await new Promise<void>((resolve) => server.close(() => resolve())); await db.end(); }
  });

  await t.test("anonymous me is 401 and responses are not cacheable", async () => {
    const response = await request("/api/auth/me");
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).code, "AUTH_REQUIRED");
  });

  await t.test("validates input, malformed JSON, byte length and CSRF", async () => {
    const invalid = await request("/api/auth/sign-up", { name: " ", email, password });
    assert.equal(invalid.status, 400);
    const shortPassword = await request("/api/auth/sign-up", { name: "Test", email, password: "ế".repeat(7) });
    assert.equal(shortPassword.status, 400);
    assert.equal((await shortPassword.json()).code, "INVALID_PASSWORD");
    const longPassword = await request("/api/auth/sign-up", { name: "Test", email, password: "ế".repeat(30) });
    assert.equal((await longPassword.json()).code, "INVALID_PASSWORD");
    const longPhone = await request("/api/auth/sign-up", { name: "Test", email, password, phone: "+12345678901234567890" });
    assert.equal((await longPhone.json()).code, "INVALID_PHONE");
    const malformed = await fetch(base + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
    assert.equal(malformed.status, 400);
    const noHeader = await fetch(base + "/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    assert.equal(noHeader.status, 403);
    const foreign = await fetch(base + "/api/auth/logout", { method: "POST", headers: {
      "Content-Type": "application/json", "X-CSRF-Protection": "1", Origin: "https://foreign.example",
    }, body: "{}" });
    assert.equal(foreign.status, 403);
    const oversized = await fetch(base + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: "x".repeat(20000) }) });
    assert.equal(oversized.status, 413);
  });

  await t.test("sign-up accepts eight characters, normalizes email, stores bcrypt and forces USER", async () => {
    const response = await request("/api/auth/sign-up", { name: "  Người thử  ", email: `  ${email.toUpperCase()}  `, password, role: "ADMIN", enabled: 0 });
    assert.equal(response.status, 201);
    const { user } = await response.json();
    assert.match(user.id, /^[1-9]\d*$/);
    assert.equal(user.role, "USER");
    assert.equal(user.name, "Người thử");
    assert.equal(user.email, email);
    assert.equal(user.phone, null);
    assert.deepEqual(Object.keys(user).sort(), ["email", "id", "name", "phone", "role"]);
    assert.equal(response.headers.get("set-cookie"), null);
    const [rows] = await db.execute<RowDataPacket[]>("SELECT PasswordHash, Enabled FROM Users WHERE Email = ?", [email]);
    assert.match(rows[0].PasswordHash, /^\$2b\$12\$/);
    assert.notEqual(rows[0].PasswordHash, password);
    assert.equal(rows[0].Enabled, 1);
    assert.equal(await verifyPassword(password, rows[0].PasswordHash), true);
  });

  await t.test("normalized duplicate email is 409", async () => {
    const response = await request("/api/auth/sign-up", { name: "Other", email: email.toUpperCase(), password });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, "EMAIL_EXISTS");
  });

  await t.test("wrong password, unknown user and fake demo hash fail safely", async () => {
    await db.execute("INSERT INTO Users (Name, Email, PasswordHash) VALUES ('Test fake hash', ?, ?)", [fakeEmail, "$argon2id$" + "x".repeat(60)]);
    for (const [loginEmail, loginPassword] of [[email, "wrong password"], ["absent@example.invalid", password], [fakeEmail, password]]) {
      const response = await request("/api/auth/login", { email: loginEmail, password: loginPassword });
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), { code: "INVALID_CREDENTIALS", message: "Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị tắt." });
    }
  });

  await t.test("login restores profile and cookie is HttpOnly, SameSite and API-scoped", async () => {
    const response = await request("/api/auth/login", { email: ` ${email.toUpperCase()} `, password });
    assert.equal(response.status, 200);
    const setCookie = response.headers.get("set-cookie")!;
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(setCookie, /Path=\/api/);
    assert.match(setCookie, /Max-Age=28800/);
    cookie = setCookie.split(";")[0];
    assert.equal((await (await request("/api/auth/me", undefined, cookie)).json()).user.email, email);
  });

  function grantAdmin(target: string) {
    const script = fileURLToPath(new URL("../src/grant-admin.ts", import.meta.url));
    return spawnSync(process.execPath, [script, target], { encoding: "utf8", timeout: 10000 });
  }

  await t.test("only a matching active local account can be promoted by the CLI", async () => {
    assert.equal((await request("/admin-probe")).status, 401);
    assert.equal((await request("/admin-probe", undefined, cookie)).status, 403);
    assert.equal(grantAdmin("missing-" + email).status, 1);
    assert.equal(grantAdmin(email.replace("auth", "áuth")).status, 1);
    assert.equal((await request("/admin-probe", undefined, cookie)).status, 403);
    assert.equal(grantAdmin(email.toUpperCase()).status, 0);
    assert.equal(grantAdmin(email).status, 0);
    assert.equal((await request("/admin-probe", undefined, cookie)).status, 200);
    assert.equal((await (await request("/api/auth/me", undefined, cookie)).json()).user.role, "ADMIN");
    await db.execute("UPDATE Users SET Role = 'USER' WHERE Email = ?", [email]);
    assert.equal((await request("/admin-probe", undefined, cookie)).status, 403);
  });

  await t.test("disabled accounts cannot log in and existing sessions are revoked", async () => {
    await db.execute("UPDATE Users SET Enabled = 0 WHERE Email = ?", [email]);
    assert.equal(grantAdmin(email).status, 1);
    assert.equal((await request("/api/auth/login", { email, password })).status, 401);
    assert.equal((await request("/api/auth/me", undefined, cookie)).status, 401);
    await db.execute("UPDATE Users SET Enabled = 1 WHERE Email = ?", [email]);
    assert.equal((await request("/api/auth/me", undefined, cookie)).status, 401);
  });

  await t.test("new login rotates session and logout invalidates replay of the old cookie", async () => {
    const first = await request("/api/auth/login", { email, password });
    const firstCookie = first.headers.get("set-cookie")!.split(";")[0];
    const second = await request("/api/auth/login", { email, password }, firstCookie);
    const secondCookie = second.headers.get("set-cookie")!.split(";")[0];
    assert.notEqual(firstCookie, secondCookie);
    assert.equal((await request("/api/auth/me", undefined, firstCookie)).status, 401);
    const response = await request("/api/auth/logout", {}, secondCookie);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("set-cookie")!, /Expires=Thu, 01 Jan 1970/);
    assert.equal((await request("/api/auth/me", undefined, secondCookie)).status, 401);
    assert.equal((await request("/api/auth/logout", {})).status, 200);
  });

  await t.test("authentication attempt limit returns 429 and Retry-After", async () => {
    assert.equal((await request("/limited")).status, 200);
    assert.equal((await request("/limited")).status, 200);
    const response = await request("/limited");
    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get("retry-after")) > 0);
  });
});

test("sessions expire, cannot be forged, and are isolated across store instances", (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const store = new SessionStore(1000);
  const token = store.create("9007199254740993");
  assert.equal(store.get(token)?.userId, "9007199254740993");
  assert.equal(store.get("forged"), undefined);
  assert.equal(new SessionStore().get(token), undefined);
  t.mock.timers.tick(1001);
  assert.equal(store.get(token), undefined);
});
