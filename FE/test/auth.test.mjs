import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

test("frontend authentication API contract", async (t) => {
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false } });
  const auth = await vite.ssrLoadModule("/src/api/auth.ts");
  const { ApiError } = await vite.ssrLoadModule("/src/api/client.ts");
  const originalFetch = globalThis.fetch;
  const user = { id: "9007199254740993", name: "Người thử", email: "test@example.invalid", phone: null, role: "USER" };
  let lastRequest;
  function reply(status, data) {
    globalThis.fetch = async (path, options) => {
      lastRequest = { path, ...options };
      return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
    };
  }
  t.after(async () => { globalThis.fetch = originalFetch; await vite.close(); });

  await t.test("me preserves BIGINT strings and sends same-origin cookies without caching", async () => {
    reply(200, { user });
    assert.deepEqual(await auth.getCurrentUser(), user);
    assert.equal(lastRequest.path, "/api/auth/me");
    assert.equal(lastRequest.method, "GET");
    assert.equal(lastRequest.credentials, "same-origin");
    assert.equal(lastRequest.cache, "no-store");
    assert.ok(lastRequest.signal instanceof AbortSignal);
  });
  await t.test("only 401 means anonymous; service failures remain visible", async () => {
    reply(401, { code: "AUTH_REQUIRED", message: "Đăng nhập lại" });
    assert.equal(await auth.getCurrentUser(), null);
    reply(503, { code: "SERVICE_UNAVAILABLE", message: "Dịch vụ tạm thời không sẵn sàng." });
    await assert.rejects(auth.getCurrentUser(), (error) => error instanceof ApiError && error.status === 503);
  });
  await t.test("login posts JSON and required CSRF header with the exact password", async () => {
    reply(200, { user });
    await auth.login("test@example.invalid", "  password with spaces  ");
    assert.equal(lastRequest.path, "/api/auth/login");
    assert.equal(lastRequest.method, "POST");
    assert.equal(lastRequest.headers["X-CSRF-Protection"], "1");
    assert.equal(lastRequest.headers["Content-Type"], "application/json");
    assert.deepEqual(JSON.parse(lastRequest.body), { email: "test@example.invalid", password: "  password with spaces  " });
  });
  await t.test("sign-up surfaces duplicate-email codes and Vietnamese messages", async () => {
    reply(409, { code: "EMAIL_EXISTS", message: "Email này đã được đăng ký." });
    await assert.rejects(auth.signUp({ name: "Test", email: user.email, password: "password test 123" }),
      (error) => error instanceof ApiError && error.code === "EMAIL_EXISTS" && error.message === "Email này đã được đăng ký.");
  });
  await t.test("invalid successful profile is rejected rather than creating a fake signed-in state", async () => {
    for (const invalid of [{ ...user, id: 9007199254740992 }, { ...user, role: "OWNER" }, { user: null }]) {
      reply(200, invalid.user === null ? invalid : { user: invalid });
      await assert.rejects(auth.getCurrentUser(), /Dữ liệu tài khoản không hợp lệ/);
    }
  });
  await t.test("logout posts JSON for server-side invalidation", async () => {
    reply(200, { message: "Đã đăng xuất." });
    await auth.logout();
    assert.equal(lastRequest.path, "/api/auth/logout");
    assert.equal(lastRequest.body, "{}");
    assert.equal(lastRequest.headers["X-CSRF-Protection"], "1");
  });
  await t.test("non-JSON errors and network failures are handled", async () => {
    globalThis.fetch = async () => new Response("Proxy unavailable", { status: 502 });
    await assert.rejects(auth.getCurrentUser(), (error) => error instanceof ApiError && error.status === 502);
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    await assert.rejects(auth.getCurrentUser(), TypeError);
  });
});
