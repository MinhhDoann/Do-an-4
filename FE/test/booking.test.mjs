import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { createElement, act } from "react";

test("booking flow in React", async t => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/show-times/1" });
  const { window } = dom;
  const { document } = window;
  const original = globalThis.fetch;
  Object.assign(globalThis, {
    window, document, location: window.location, history: window.history,
    HTMLElement: window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true,
  });
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.getElementById("root"));
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true }, cacheDir: "node_modules/.vite-booking-tests" });
  t.after(async () => {
    await act(async () => root.unmount());
    await vite.close();
    window.close();
    globalThis.fetch = original;
  });
  const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
  const { getSeats } = await vite.ssrLoadModule("/src/api/showTimes.ts");
  const { returnPath } = await vite.ssrLoadModule("/src/utils/booking.ts");
  const user = { id: "42", name: "Người mua", phone: "0901234567", email: "buyer@example.invalid", role: "USER" };
  const seats = Array.from({ length: 11 }, (_, i) => ({
    id: String(9007199254740993n + BigInt(i)), name: "A" + (i + 1), x: 50 * (i + 1), y: 50,
    areaId: "1", areaName: "Hàng đầu", price: "125000", color: "#CC6622",
    state: ["HELD", "REVIEW", "SOLD", "BLOCKED"][i - 7] ?? "AVAILABLE",
  }));
  const show = { id: "1", showId: "2", name: "Đêm nhạc thử", image: null, info: null,
    place: "Sân khấu", address: "Đà Lạt", price: "125000", state: "OPEN",
    startAt: "2027-01-16T10:30:00Z", endAt: "2027-01-16T12:30:00Z", serverTime: "2027-01-15T09:00:00Z",
    bookingClosesAt: "2027-01-16T08:30:00Z", canBook: true,
    map: { id: "2", name: "Sơ đồ thử", width: 600, height: 200 }, seats };
  let signedIn = false;
  let registeredPassword;
  let conflict = true;
  let submitted;
  let order;
  let action;
  let queueReads = 0;
  let decisions = [];
  const respond = (data, status = 200) => new Response(JSON.stringify(data), { status });
  globalThis.fetch = async (url, init) => {
    switch (url) {
      case "/api/auth/me": return signedIn ? respond({ user }) : respond({}, 401);
      case "/api/auth/sign-up":
        registeredPassword = JSON.parse(init.body).password;
        return respond({ user }, 201);
      case "/api/auth/login": signedIn = true; return respond({ user });
      case "/api/show-times/1":
      case "/api/show-times/1/seats": return respond(show);
      case "/api/orders/active": return respond({ order: order ?? null });
      case "/api/orders/19": return respond(order);
      case "/api/orders/19/payment":
      case "/api/orders/19/void":
        action = { url, method: init.method, csrf: init.headers["X-CSRF-Protection"], body: JSON.parse(init.body) };
        order.state = url.endsWith("/void") ? "VOID" : "REVIEW";
        if (order.state === "REVIEW") order.sentAt = show.serverTime;
        return respond(order);
      case "/api/admin/payments?state=WAIT": {
        queueReads++;
        const payments = ["19", "20"].filter(id => !decisions.some(d => d.id === id)).map(orderId =>
          ({ ...order, orderId, amount: order.total, sentAt: show.serverTime, dueAt: "2027-01-16T09:00:00Z" }));
        return respond({ payments, serverTime: "2027-01-16T09:10:00Z" });
      }
      case "/api/admin/orders/19/payment-check":
      case "/api/admin/orders/20/payment-check": {
        const id = url.split("/")[4];
        const body = JSON.parse(init.body);
        decisions.push({ id, body, csrf: init.headers["X-CSRF-Protection"] });
        return respond({ orderId: id, state: body.approve ? "PAID" : "REJECTED" });
      }
      case "/api/orders": {
        submitted = { body: JSON.parse(init.body), csrf: init.headers["X-CSRF-Protection"] };
        if (conflict) {
          conflict = false;
          seats[0].state = "HELD";
          return respond({ code: "SEAT_UNAVAILABLE", message: "Ghế vừa được giữ." }, 409);
        }
        order = { ...submitted.body, orderId: "19", name: show.name, place: show.place, address: show.address,
          startAt: show.startAt, total: "125000", state: "HELD", serverTime: show.serverTime,
          madeAt: show.serverTime, holdUntil: "2027-01-15T09:15:00Z", seats: [seats[1]] };
        return respond(order, 201);
      }
      default: throw new Error("Unexpected request " + url);
    }
  };
  const el = selector => {
    const node = document.querySelector(selector);
    assert.ok(node, "Missing " + selector + " at " + window.location.pathname);
    return node;
  };
  const click = selector => act(async () => {
    el(selector).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
  });
  const seat = n => '[role=button][aria-label^="A' + n + ',"]';
  const fill = (selector, value) => {
    const field = el(selector);
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(field, value);
    field.dispatchEvent(new window.Event("input", { bubbles: true }));
  };

  await act(async () => root.render(createElement(App)));
  await t.test("show detail opens the correct seat map", async () => {
    assert.match(el(".show-detail").textContent, /17:30/);
    await click(".detail-action a");
    assert.equal(window.location.pathname, "/show-times/1/seats");
    assert.equal(document.querySelectorAll(".map-seat").length, 11);
  });
  await t.test("only available seats can be selected, with a maximum of six", async () => {
    for (const n of [8,9,10,11]) await click(seat(n));
    assert.equal(document.querySelectorAll(".seat-chips button").length, 0);
    for (const n of [1,2,3,4,5,6,7]) await click(seat(n));
    assert.equal(document.querySelectorAll(".seat-chips button").length, 6);
    assert.match(el(".booking-total").textContent, /750\.000/);
    for (const n of [3,4,5,6]) await click(seat(n));
  });
  await t.test("sign-up rejects seven characters and accepts eight", async () => {
    await click(".booking-summary a");
    await click('.auth-switch a[href="/sign-up"]');
    assert.equal(el("#signup-password").minLength, 8);
    assert.equal(el("#signup-confirmation").minLength, 8);
    assert.match(el("#password-help").textContent, /8 ký tự/);
    await act(async () => {
      fill("#signup-name", user.name);
      fill("#signup-email", user.email);
      fill("#signup-password", "1234567");
      fill("#signup-confirmation", "1234567");
    });
    await click(".auth-submit");
    assert.equal(registeredPassword, undefined);
    assert.match(el(".auth-error").textContent, /8 ký tự/);
    await act(async () => {
      fill("#signup-password", "12345678");
      fill("#signup-confirmation", "12345678");
    });
    await click(".auth-submit");
    assert.equal(registeredPassword, "12345678");
  });
  await t.test("login returns to selected seats and prefills the buyer", async () => {
    assert.equal(window.location.pathname, "/login");
    await act(async () => {
      fill("#login-email", user.email);
      fill("#login-password", registeredPassword);
    });
    await click(".auth-submit");
    assert.equal(window.location.pathname, "/show-times/1/seats");
    assert.equal(el("#buyer-phone").value, user.phone);
    assert.equal(document.querySelectorAll(".seat-chips button").length, 2);
  });
  await t.test("409 refresh removes only the conflicting seat, then opens the confirmed order", async () => {
    await click(".buyer-form button");
    assert.match(el('[role="alert"]').textContent, /vừa được giữ/);
    assert.equal(document.querySelectorAll(".seat-chips button").length, 1);
    assert.equal(el(seat(1)).getAttribute("aria-disabled"), "true");
    await click(".buyer-form button");
    assert.equal(submitted.csrf, "1");
    assert.deepEqual(submitted.body, { showTimeId: "1", seatIds: [seats[1].id],
      buyerName: user.name, phone: user.phone, email: user.email });
    assert.equal(window.location.pathname, "/orders/19");
    assert.match(el(".receipt").textContent, /125\.000/);
    assert.match(el(".hold-time").textContent, /15:00|14:59/);
  });
  await t.test("the countdown rechecks expiry on the server and offers a return to the map", async () => {
    order.serverTime = "2027-01-15T09:14:59.900Z";
    await click(".refresh-order");
    assert.equal(el(".hold-time").textContent, "00:01");
    order.state = "EXPIRED";
    order.serverTime = order.holdUntil;
    await act(async () => new Promise(resolve => setTimeout(resolve, 1100)));
    assert.match(el(".receipt h1").textContent, /Đã hết hạn/);
    assert.equal(el(".receipt header a").pathname, "/show-times/1/seats");
    assert.equal(document.querySelector(".hold-time"), null);
    assert.equal(document.querySelector(".demo-payment"), null);
  });
  await t.test("cancel requires confirmation, releases the order and removes its QR", async () => {
    order.state = "HELD";
    order.serverTime = show.serverTime;
    await click(".refresh-order");
    assert.match(el(".qr-info svg title").textContent, /19/);
    await click(".demo-payment .button-outline");
    assert.equal(action, undefined);
    await click(".void-confirm .button-outline");
    assert.equal(action, undefined);
    await click(".demo-payment .button-outline");
    await click(".danger-button");
    assert.deepEqual(action, { url: "/api/orders/19/void", method: "POST", csrf: "1", body: {} });
    assert.match(el(".receipt h1").textContent, /Đã hủy/);
    assert.equal(document.querySelector(".demo-payment"), null);
  });
  await t.test("reporting shows REVIEW until a server decision", async () => {
    order.state = "HELD";
    await click(".refresh-order");
    await click(".demo-payment .booking-primary");
    assert.deepEqual(action, { url: "/api/orders/19/payment", method: "POST", csrf: "1", body: {} });
    assert.match(el(".receipt h1").textContent, /Chờ duyệt/);
    assert.equal(document.querySelector(".demo-payment, .hold-time"), null);
    order.state = "PAID";
    await click(".refresh-order");
    assert.match(el(".receipt h1").textContent, /Đã thanh toán/);
  });
  await t.test("only admins can access the queue, confirm decisions with notes and refresh", async () => {
    assert.equal(document.querySelector('a[href="/admin/payments"]'), null);
    await act(async () => {
      window.history.pushState({}, "", "/admin/payments");
      window.dispatchEvent(new window.PopStateEvent("popstate"));
    });
    assert.match(el("main").textContent, /không có quyền/);
    assert.equal(queueReads, 0);
    user.role = "ADMIN";
    await act(async () => window.dispatchEvent(new window.Event("focus")));
    assert.equal(document.querySelectorAll(".review-card").length, 2);
    assert.match(el(".overdue").textContent, /24 giờ/);
    assert.match(el(".review-details").textContent, /A2/);
    await act(async () => {
      const note = el("#note-19");
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(note, " Đã kiểm tra ");
      note.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
    await click(".review-card .booking-primary");
    assert.equal(decisions.length, 0);
    await click(".review-confirm .booking-primary");
    assert.equal(document.querySelectorAll(".review-card").length, 1);
    await click(".review-card .button-outline");
    await click(".review-confirm .danger-button");
    assert.deepEqual(decisions, [
      { id: "19", body: { approve: true, note: "Đã kiểm tra" }, csrf: "1" },
      { id: "20", body: { approve: false, note: "" }, csrf: "1" },
    ]);
    assert.match(el(".review-empty").textContent, /Không có/);
    assert.equal(queueReads, 3);
  });
  await t.test("reject unknown states and unsafe return links", async () => {
    seats[2].state = "OTHER";
    await assert.rejects(getSeats("1", new AbortController().signal), /không hợp lệ/);
    assert.equal(returnPath("//other.example"), "/");
  });
});
