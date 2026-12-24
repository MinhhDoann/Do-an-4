import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { startHoldJob } from "../src/jobs/hold.job.ts";

test("hold job recovers from errors, serializes runs and stops during a run", { timeout: 3000 }, async t => {
  const log = t.mock.method(console, "error", () => {});
  let started!: () => void;
  let release!: () => void;
  const second = new Promise<void>(resolve => { started = resolve; });
  const gate = new Promise<void>(resolve => { release = resolve; });
  let calls = 0;
  const job = startHoldJob(async () => {
    calls++;
    if (calls === 1) throw new Error("test failure");
    started();
    await gate;
  }, 5);
  t.after(() => { job.stop(); release(); });
  await job.first;
  assert.equal(log.mock.callCount(), 1);
  // Keep the test process alive while waiting for the unref'ed scheduler.
  const keepAlive = setTimeout(() => {}, 3000);
  t.after(() => clearTimeout(keepAlive));
  await second;
  await wait(30);
  assert.equal(calls, 2);
  job.stop();
  release();
  await wait(30);
  assert.equal(calls, 2);
});
