import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import { createOrder, getActiveOrder } from "../api/orders";
import type { Buyer } from "../api/orders";
import { getSeats } from "../api/showTimes";
import { availableSelection, price, seatTotal, toggleSeat, when } from "../utils/booking";
import { useBookingData, useBookingOpen } from "../utils/useBookingData";
import BookingStatus from "../component/BookingStatus";
import BuyerForm from "../component/BuyerForm";
import SeatMap from "../component/SeatMap";

export default function SeatPage() {
  const { id = "" } = useParams();
  return <Selection key={id} id={id} />;
}

function Selection({ id }: { id: string }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: plan, error, reload, loading, received } = useBookingData(id, getSeats);
  const open = useBookingOpen(plan, received);
  const [ids, setIds] = useState<string[]>(() => Array.isArray(location.state?.seatIds) ? location.state.seatIds : []);
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [active, setActive] = useState<{ userId: string; orderId: string; expiresAt?: number }>();
  const userId = auth.user?.id;
  const activeId = active && active.userId === userId ? active.orderId : "";

  useEffect(() => {
    if (!userId || !received) { setActive(undefined); return; }
    const controller = new AbortController();
    getActiveOrder(controller.signal).then(order => {
      if (controller.signal.aborted) return;
      setActive(order ? {
        userId, orderId: order.orderId,
        expiresAt: order.state === "HELD" ? Date.now() + Date.parse(order.holdUntil) - Date.parse(order.serverTime) : undefined,
      } : undefined);
    }).catch(() => {
      // Do not keep retrying an old deadline if the active order cannot be read.
      if (!controller.signal.aborted) setActive(undefined);
    });
    return () => controller.abort();
  }, [userId, received]);

  // Even a tab left open on the map can recover when a hold is released.
  useEffect(() => {
    if (!plan || loading || submitting) return;
    if (!activeId && !plan.seats.some(s => s.state === "HELD" || s.state === "REVIEW")) return;
    const delay = activeId && active?.expiresAt ? active.expiresAt - Date.now() : 60_000;
    const timer = window.setTimeout(reload, Math.max(1000, Math.min(60_000, delay)));
    return () => window.clearTimeout(timer);
  }, [activeId, active, plan, loading, submitting, reload]);

  useEffect(() => {
    if (!plan) return;
    setIds(previous => availableSelection(plan.seats, previous).map(s => s.id));
  }, [plan]);

  if (!plan) return <BookingStatus error={error} retry={reload} />;
  const selected = availableSelection(plan.seats, ids);
  const disabled = !open || submitting || loading;
  const loginState = { from: location.pathname, seatIds: selected.map(seat => seat.id) };

  async function submit(buyer: Buyer) {
    if (!selected.length || disabled || auth.loading || !userId) return;
    setSubmitting(true);
    setNotice("");
    try {
      const order = await createOrder({ ...buyer, showTimeId: id, seatIds: selected.map(s => s.id) });
      navigate("/orders/" + order.orderId, { replace: true });
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        await auth.refresh();
        setNotice("Phiên đã hết hạn. Bạn hãy đăng nhập lại để giữ ghế.");
        return;
      }
      const uncertain = !(failure instanceof ApiError) || failure.status >= 500;
      setNotice(uncertain ? "Chưa xác nhận được kết quả. Hãy kiểm tra đơn đang giữ trước khi thử lại." : failure.message);
      if (uncertain || (failure instanceof ApiError && failure.status === 409)) reload();
    } finally { setSubmitting(false); }
  }

  return <main id="main" className="container booking">
    <Link className="back-link" to={"/show-times/" + id}>← Chi tiết suất diễn</Link>
    <div className="booking-heading">
      <div><span className="eyebrow"><span className="small-line" />CHỌN GHẾ</span>
        <h1 tabIndex={-1}>{plan.name}</h1>
        <p>{when(plan.startAt)} · {plan.place}</p>
      </div>
      <button className="button button-outline" disabled={loading || submitting}
        onClick={() => { setNotice(""); reload(); }}>{loading ? "Đang cập nhật…" : "Cập nhật ghế"}</button>
    </div>
    {!open && <p className="booking-warning" role="status">Đã ngừng nhận đơn cho suất này. Bạn vẫn có thể xem sơ đồ ghế.</p>}
    <div className="booking-grid">
      <SeatMap plan={plan} selected={selected} disabled={disabled}
        onToggle={seat => { setNotice(""); setIds(previous => toggleSeat(previous, seat)); }} />
      <aside className="booking-summary" aria-label="Lựa chọn của bạn">
        <h2>Ghế của bạn <small>{selected.length}/6</small></h2>
        <div className="seat-chips">
          {selected.length ? selected.map(seat =>
            <button key={seat.id} aria-label={"Bỏ ghế " + seat.name} disabled={submitting}
              onClick={() => setIds(old => old.filter(value => value !== seat.id))}>{seat.name} ×</button>)
            : <p>Chọn tối đa 6 ghế trống trên sơ đồ.</p>}
        </div>
        {selected.length === 6 && <p role="status">Đã chọn đủ 6 ghế. Bỏ một ghế để đổi chỗ.</p>}
        <div className="booking-total" aria-live="polite">Tạm tính <strong>{price(seatTotal(selected))}</strong></div>
        {notice && <p className="auth-error" role="alert">{notice}</p>}
        {userId && activeId ? <div className="booking-active">
          <p>Bạn đang có một đơn giữ ghế hoặc chờ duyệt.</p>
          <Link className="button booking-primary" to={"/orders/" + activeId}>Xem đơn #{activeId}</Link>
        </div> : !open ? <Link className="back-link" to="/#shows">Chọn suất khác →</Link> :
          auth.user ? <BuyerForm key={auth.user.id} user={auth.user} submitting={submitting}
            disabled={disabled || !selected.length || auth.loading} onSubmit={submit} /> :
          auth.loading ? <p role="status">Đang kiểm tra phiên…</p> :
          <Link className="button booking-primary" to="/login" state={loginState}>Đăng nhập để giữ ghế</Link>}
        {open && !activeId && <p className="booking-help">Ghế chỉ được giữ sau khi tạo đơn thành công.</p>}
      </aside>
    </div>
  </main>;
}
