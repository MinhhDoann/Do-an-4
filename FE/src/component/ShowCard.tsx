import Icon from "./Icon";
import type { Show } from "../types";
import { money, dateFormat, timeFormat } from "../utils/format";

interface ShowCardProps {
  show: Show;
  onOpen: (show: Show) => void;
}

export default function ShowCard({ show, onOpen }: ShowCardProps) {
  const date = new Date(show.date);
  return (
    <article className="show-card">
      <button
        className={`show-poster poster-${show.theme}`}
        onClick={() => onOpen(show)}
        aria-label={`Xem chi tiết ${show.name}`}
      >
        <img
          src={show.image}
          alt={show.imageAlt}
          loading="lazy"
          width="900"
          height="600"
        />
        <div className="poster-shade" />
        <div className="poster-top">
          <span className="poster-brand">lululola.</span>
          <span className="poster-type">{show.type}</span>
        </div>
        <div className="poster-text">
          <span className="poster-small">MỘT CHIẾC HẸN VỚI ÂM NHẠC</span>
          <span className="poster-title">{show.name}</span>
          <span className="poster-note">{show.note}</span>
        </div>
        <div className="poster-bottom">
          <span>ĐÀ LẠT · LIVE MUSIC</span>
          <span>{dateFormat.format(date).slice(0, 5)}</span>
        </div>
      </button>
      <div className="show-info">
        <div className="show-category">
          <span>{show.type}</span>
          <span className="small-dot" />
          <span>Đà Lạt</span>
        </div>
        <h3>
          <button onClick={() => onOpen(show)}>{show.name}</button>
        </h3>
        <div className="show-date">
          <span>
            <Icon name="calendar" size={16} />
            {dateFormat.format(date)}
          </span>
          <span>
            <Icon name="clock" size={16} />
            {timeFormat.format(date)}
          </span>
        </div>
        <p className="show-place">
          <Icon name="pin" size={16} />
          {show.place}
        </p>
        <div className="show-action">
          <div className="price">
            <span>Giá từ</span>
            <strong>{money.format(show.price)}</strong>
          </div>
          <button
            className="button button-outline button-small"
            onClick={() => onOpen(show)}
          >
            Xem chi tiết
          </button>
        </div>
      </div>
    </article>
  );
}
