import { Link } from "react-router";

export default function BookingStatus({ error, retry }: { error?: string; retry: () => void }) {
  return <main id="main" className="container booking status-page">
    {error ? <>
      <h1>Chưa thể mở trang</h1>
      <p role="alert">{error}</p>
      <button className="button button-outline" onClick={retry}>Thử lại</button>
      <Link className="back-link" to="/#shows">← Lịch diễn</Link>
    </> : <p role="status">Đang tải thông tin…</p>}
  </main>;
}
