import { db } from "../db.ts";

export async function expireOrders() {
  await db.query("CALL ExpireOrders()");
}

// Schedule after completion, including after a transient failure. ExpireOrders
// also serializes changes with the other sales procedures inside MySQL.
export function startHoldJob(run = expireOrders, delayMs = 60_000) {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  async function tick() {
    try {
      await run();
    } catch {
      console.error("Không dọn được đơn hết hạn. Kiểm tra kết nối và quyền chạy ExpireOrders.");
    } finally {
      if (!stopped) timer = setTimeout(tick, delayMs).unref();
    }
  }
  const first = tick();
  return {
    first,
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
