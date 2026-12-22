import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../api/client";
import type { ShowDetail } from "../api/showTimes";

export function useBookingData<T>(id: string, load: (id: string, signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ id: string; data?: T; error?: string; loading: boolean; received: number }>(
    { id, loading: true, received: 0 },
  );
  useEffect(() => {
    const controller = new AbortController();
    setState(old => ({ id, data: old.id === id ? old.data : undefined, loading: true, received: old.received }));
    load(id, controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ id, data, loading: false, received: Date.now() });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ id, error: error instanceof ApiError ? error.message :
        "Không tải được dữ liệu. Vui lòng kiểm tra kết nối và thử lại.", loading: false, received: 0 });
    });
    return () => controller.abort();
  }, [id, load, attempt]);
  const reload = useCallback(() => setAttempt(n => n + 1), []);
  const replaceData = useCallback((data: T) => {
    setState({ id, data, loading: false, received: Date.now() });
  }, [id]);
  return { ...state, data: id === state.id ? state.data : undefined, reload, replaceData };
}

// Only wake the seat map at the cutoff. The per-second timer is for receipts.
export function useBookingOpen(show: ShowDetail | undefined, received: number) {
  const end = show?.canBook ? received + Date.parse(show.bookingClosesAt) - Date.parse(show.serverTime) : 0;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (end <= now) return;
    const timeout = window.setTimeout(() => setNow(Date.now()), Math.min(end - Date.now(), 2_147_483_647));
    return () => window.clearTimeout(timeout);
  }, [end, now]);
  return end > Math.max(received, now);
}

export function useSecondsLeft(deadline: string | undefined, serverTime: string | undefined, received: number) {
  const [now, setNow] = useState(Date.now);
  const end = deadline && serverTime ? received + Date.parse(deadline) - Date.parse(serverTime) : 0;
  const remaining = Math.max(0, Math.ceil((end - Math.max(now, received)) / 1000));
  const running = remaining > 0;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  return remaining;
}
