import { when } from "../utils/booking";

export default function HoldTimer({ seconds, until }: { seconds: number; until: string }) {
  if (!seconds) return <p role="status">Đang kiểm tra hạn giữ ghế…</p>;
  return <>
    <p>Thời gian giữ ghế còn lại</p>
    <strong className="hold-time" role="timer">
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
    </strong>
    <p>Giữ đến {when(until)} · Chưa thanh toán</p>
  </>;
}
