import { useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../../auth/AuthContext";
import { getPayments, reviewPayment } from "../../api/admin";
import type { WaitingPayment } from "../../api/admin";
import { ApiError } from "../../api/client";
import { useBookingData } from "../../utils/useBookingData";
import { when, price } from "../../utils/booking";
import BookingStatus from "../../component/BookingStatus";

export default function ReviewPage() {
  const { user, loading } = useAuth();
  if (user?.role === "ADMIN") return <ReviewQueue key={user.id} />;
  return <main id="main" className="container booking status-page">
    {loading ? <p role="status">Đang kiểm tra quyền…</p> : user ?
      <><h1>Bạn không có quyền quản trị</h1><Link to="/">Về trang chủ</Link></> :
      <Link className="button button-outline" to="/login" state={{ from: "/admin/payments" }}>Đăng nhập để duyệt thanh toán</Link>}
  </main>;
}

function ReviewQueue() {
  const auth = useAuth();
  const { data, error, loading, reload } = useBookingData("WAIT", getPayments);
  const [pending, setPending] = useState("");
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const busy = !!pending || loading || auth.loading;

  async function decide(id: string, approve: boolean, note: string) {
    if (busy) return;
    setFailure("");
    setNotice("");
    setPending(id);
    try {
      await reviewPayment(id, approve, note);
      setNotice((approve ? "Đã xác nhận thanh toán cho đơn #" : "Đã từ chối thanh toán cho đơn #") + id + ".");
    } catch (err) {
      if (err instanceof ApiError && [401, 403].includes(err.status)) await auth.refresh();
      setFailure(err instanceof ApiError ? err.message : "Chưa xác nhận được kết quả. Hãy kiểm tra lại danh sách.");
    } finally {
      setPending("");
      reload();
    }
  }

  if (!data) return <BookingStatus error={error} retry={reload} />;
  return <main id="main" className="container booking review-page">
    <div className="booking-heading">
      <div>
        <span className="eyebrow">QUẢN TRỊ VIÊN</span>
        <h1 tabIndex={-1}>Duyệt thanh toán</h1>
        <p>{data.payments.length} đơn chờ duyệt · Yêu cầu cũ nhất xếp trước</p>
      </div>
      <button className="button button-outline" disabled={busy} onClick={() => {
        setFailure(""); setNotice(""); reload();
      }}>{loading ? "Đang tải…" : "Làm mới"}</button>
    </div>
    {notice && <p role="status" className="auth-success">{notice}</p>}
    {failure && <p role="alert" className="auth-error">{failure}</p>}
    {!data.payments.length && <p className="review-empty" role="status">Không có thanh toán nào đang chờ duyệt.</p>}
    {data.payments.map(item => <ReviewCard key={item.orderId} item={item} busy={busy}
      overdue={Date.parse(item.dueAt) <= Date.parse(data.serverTime)}
      saving={pending === item.orderId} onDecide={decide} />)}
  </main>;
}

interface ReviewProps {
  item: WaitingPayment; busy: boolean; saving: boolean; overdue: boolean;
  onDecide: (id: string, approve: boolean, note: string) => Promise<void>;
}

function ReviewCard({ item, busy, saving, overdue, onDecide }: ReviewProps) {
  const [note, setNote] = useState("");
  const [decision, setDecision] = useState<boolean | null>(null);
  const matches = item.amount === item.total
    && item.seats.reduce((sum, seat) => sum + BigInt(seat.price), 0n) === BigInt(item.amount);
  return <article className="review-card">
    <header>
      <div><span className="eyebrow">ĐƠN #{item.orderId}</span><h2>{item.name}</h2></div>
      <strong>{price(item.amount)}</strong>
    </header>
    <p>{when(item.startAt)} · {item.place}</p>
    <div className="review-details">
      <div><h3>Người mua</h3><p>{item.buyerName}</p><p>{item.phone}</p><p>{item.email}</p></div>
      <div><h3>Ghế đã chọn</h3>
        {item.seats.map((seat, i) => <p key={i}>{seat.name} · {seat.areaName} · {price(seat.price)}</p>)}
      </div>
      <div><h3>Thời gian xử lý</h3><p>Gửi lúc {when(item.sentAt)}</p>
        <p className={overdue ? "overdue" : ""}>{overdue ? "Quá mốc 24 giờ" : "Nên duyệt trước"} · {when(item.dueAt)}</p>
      </div>
    </div>
    {!matches && <p className="auth-error" role="alert">Số tiền không khớp. Kiểm tra lại dữ liệu trước khi duyệt.</p>}
    <label htmlFor={"note-" + item.orderId}>Ghi chú nội bộ (không bắt buộc)</label>
    <textarea id={"note-" + item.orderId} rows={2} maxLength={500} value={note} disabled={busy}
      onChange={e => setNote(e.target.value)} />
    {decision === null ? <div className="payment-actions">
      <button disabled={busy || !matches} className="button booking-primary" onClick={() => setDecision(true)}>Chấp nhận</button>
      <button disabled={busy || !matches} className="button button-outline" onClick={() => setDecision(false)}>Từ chối</button>
    </div> : <div className="review-confirm">
      <p role="alert">{decision ? "Xác nhận đã nhận " + price(item.amount) + " và bán ghế" : "Từ chối và trả lại ghế"} cho đơn #{item.orderId}?</p>
      <div className="payment-actions">
        <button className={"button " + (decision ? "booking-primary" : "danger-button")} disabled={busy || !matches}
          onClick={() => { setDecision(null); void onDecide(item.orderId, decision, note); }}>
          {decision ? "Xác nhận duyệt" : "Xác nhận từ chối"}
        </button>
        <button className="button button-outline" disabled={busy} onClick={() => setDecision(null)}>Quay lại</button>
      </div>
    </div>}
    {saving && <p role="status">Đang ghi kết quả…</p>}
  </article>;
}
