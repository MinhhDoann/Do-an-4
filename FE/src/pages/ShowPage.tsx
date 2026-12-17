import { Link, useParams } from "react-router";
import { getShowTime } from "../api/showTimes";
import { useBookingData, useBookingOpen } from "../utils/useBookingData";
import { price, when } from "../utils/booking";
import { timeFormat } from "../utils/format";
import BookingStatus from "../component/BookingStatus";
import Icon from "../component/Icon";

export default function ShowPage() {
  const { id = "" } = useParams();
  const { data: show, error, reload, received } = useBookingData(id, getShowTime);
  const open = useBookingOpen(show, received);
  if (!show) return <BookingStatus error={error} retry={reload} />;
  return <main className="container booking" id="main">
    <Link to="/#shows" className="back-link">← Lịch diễn</Link>
    <article className="show-detail">
      <div className="detail-poster">
        <img src={show.image || "/images/live.jpg"} alt="" onError={event => {
          if (!event.currentTarget.src.endsWith("/images/live.jpg")) event.currentTarget.src = "/images/live.jpg";
        }} />
        <span><Icon name="music" /> lululola.</span>
      </div>
      <div className="detail-info">
        <span className="eyebrow"><span className="small-line" />THÔNG TIN SUẤT DIỄN</span>
        <h1 tabIndex={-1}>{show.name}</h1>
        <p className="concert-info">{show.info || "Thông tin chương trình đang được cập nhật."}</p>
        <p className="booking-fact"><Icon name="calendar" />{when(show.startAt)} · Kết thúc lúc {timeFormat.format(new Date(show.endAt))}</p>
        <p className="booking-fact"><Icon name="pin" /><span>{show.place}<small>{show.address}</small></span></p>
        <p className="booking-fact"><Icon name="ticket" />{show.price === null ? "Giá vé chưa công bố" : "Giá từ " + price(show.price)}</p>
        <div className="detail-action">
          <Link className="button booking-primary" to={`/show-times/${id}/seats`}>
            <Icon name="ticket" />{open ? "Chọn ghế" : "Xem sơ đồ ghế"}
          </Link>
          <p>{open ? "Nhận đặt đến " + when(show.bookingClosesAt) : "Suất diễn này đã ngừng nhận đơn mới."}</p>
        </div>
      </div>
    </article>
  </main>;
}
