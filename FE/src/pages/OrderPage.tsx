import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { changeOrder, getOrder, orderLabels } from "../api/orders";
import { ApiError } from "../api/client";
import DemoPayment from "../component/DemoPayment";
import HoldTimer from "../component/HoldTimer";
import { price, when } from "../utils/booking";
import { useBookingData, useSecondsLeft } from "../utils/useBookingData";
import BookingStatus from "../component/BookingStatus";
import Icon from "../component/Icon";

export default function OrderPage() {
  const auth = useAuth();
  const { pathname } = useLocation();
  const { id = "" } = useParams();
  if (!auth.user) return <main id="main" className="container booking status-page">
    {auth.loading ? <p role="status">Đang kiểm tra phiên…</p> :
      <Link className="button booking-primary" to="/login" state={{ from: pathname }}>Đăng nhập để xem đơn</Link>}
  </main>;
  return <Receipt key={auth.user.id + "/" + id} id={id} />;
}

function Receipt({ id }: { id: string }) {
  const auth = useAuth();
  const { data: order, error, reload, received, loading, replaceData } = useBookingData(id, getOrder);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const seconds = useSecondsLeft(order?.state === "HELD" ? order.holdUntil : undefined, order?.serverTime, received);
  const checked = useRef("");
  useEffect(() => {
    if (!pending && !loading && order?.state === "HELD" && !seconds && checked.current !== order.holdUntil) {
      checked.current = order.holdUntil;
      reload();
    }
  }, [seconds, order, reload, pending, loading]);
  useEffect(() => {
    if (order?.state !== "REVIEW" || loading) return;
    const timer = window.setTimeout(reload, 30_000);
    return () => window.clearTimeout(timer);
  }, [order, loading, reload]);
  async function actOnOrder(action: "payment" | "void") {
    if (!seconds || order?.state !== "HELD" || pending || loading || auth.loading) return;
    setPending(true);
    setNotice("");
    try {
      replaceData(await changeOrder(id, action));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) await auth.refresh();
      setNotice(err instanceof ApiError ? err.message : "Chưa xác nhận được kết quả. Vui lòng kiểm tra lại trạng thái đơn.");
      reload();
    } finally { setPending(false); }
  }
  if (!order) return <BookingStatus error={error} retry={reload} />;
  return <main className="container booking order-page" id="main">
    <Link to="/#shows" className="back-link">← Lịch diễn</Link>
    <article className="receipt">
      <header>
        <span className="eyebrow"><Icon name="ticket" /> ĐƠN #{order.orderId}</span>
        <h1 tabIndex={-1}>{orderLabels[order.state]}</h1>
        {order.state === "HELD" && <HoldTimer seconds={seconds} until={order.holdUntil} />}
        {order.state === "REVIEW" && <p role="status">Đã gửi yêu cầu{order.sentAt && " lúc " + when(order.sentAt)}.
          {" "}Ghế được giữ trong lúc chờ duyệt. Dự kiến có kết quả trong 24 giờ.</p>}
        {order.state === "PAID" && <p role="status">Quản trị viên đã xác nhận thanh toán{order.checkedAt && " lúc " + when(order.checkedAt)}.</p>}
        {["VOID", "REJECTED", "EXPIRED"].includes(order.state) && <>
          <p role="status">Đơn đã kết thúc. Ghế không còn được giữ cho đơn này.</p>
          <Link to={"/show-times/" + order.showTimeId + "/seats"}>Chọn lại ghế →</Link>
        </>}
      </header>
      <div className="receipt-body">
        <h2>{order.name}</h2>
        <p className="booking-fact"><Icon name="calendar" />{when(order.startAt)}</p>
        <p className="booking-fact"><Icon name="pin" />{order.place} · {order.address}</p>
        <ul>{order.seats.map(seat => <li key={seat.id}>
          <span><b>{seat.name}</b> · {seat.areaName}</span><span>{price(seat.price)}</span>
        </li>)}</ul>
        <div className="booking-total">Tổng tiền <strong>{price(order.total)}</strong></div>
        <h3>Thông tin người mua</h3>
        <p>{order.buyerName} · {order.phone}</p><p>{order.email}</p>
        {order.state === "HELD" && seconds > 0 && <DemoPayment order={order}
          disabled={pending || loading || auth.loading} onAction={actOnOrder} />}
        {pending && <p role="status">Đang xử lý yêu cầu…</p>}
        {notice && <p className="auth-error" role="alert">{notice}</p>}
        <button className="button button-outline refresh-order" onClick={() => { setNotice(""); reload(); }} disabled={loading || pending}>
          {loading ? "Đang kiểm tra…" : "Cập nhật trạng thái"}
        </button>
      </div>
    </article>
  </main>;
}
