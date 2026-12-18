import { useEffect, useRef } from "react";
import { Link, useLocation, useParams } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { getOrder, orderLabels } from "../api/orders";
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
  const { data: order, error, reload, received, loading } = useBookingData(id, getOrder);
  const seconds = useSecondsLeft(order?.holdUntil, order?.serverTime, received);
  const checked = useRef("");
  useEffect(() => {
    if (order?.state === "HELD" && !seconds && checked.current !== order.holdUntil) {
      checked.current = order.holdUntil;
      reload();
    }
  }, [seconds, order, reload]);
  if (!order) return <BookingStatus error={error} retry={reload} />;
  return <main className="container booking order-page" id="main">
    <Link to="/#shows" className="back-link">← Lịch diễn</Link>
    <article className="receipt">
      <header>
        <span className="eyebrow"><Icon name="ticket" /> ĐƠN #{order.orderId}</span>
        <h1 tabIndex={-1}>{orderLabels[order.state]}</h1>
        {order.state === "HELD" && (seconds ? <>
          <p>Thời gian giữ ghế còn lại</p>
          <strong className="hold-time" role="timer">
            {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
          </strong>
          <p>Giữ đến {when(order.holdUntil)} · Chưa thanh toán</p>
        </> : <p role="status">Đang kiểm tra hạn giữ ghế…</p>)}
        {order.state === "EXPIRED" && <Link to={"/show-times/" + order.showTimeId + "/seats"}>Chọn lại ghế →</Link>}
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
        <button className="button button-outline" onClick={reload} disabled={loading}>
          {loading ? "Đang kiểm tra…" : "Cập nhật trạng thái"}
        </button>
      </div>
    </article>
  </main>;
}
