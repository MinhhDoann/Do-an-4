import Icon from "./Icon";
import Logo from "./Logo";
import { Link } from "react-router";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-top">
        <div className="footer-brand">
          <Logo footer />
          <p>
            Một chút nhạc. Một chút thương.
            <br />
            Một chút Đà Lạt trong tim.
          </p>
        </div>
        <div className="footer-nav">
          <h3>Khám phá</h3>
          <Link to="/#shows">Lịch diễn</Link>
          <Link to="/#space">Không gian âm nhạc</Link>
          <Link to="/#faq">Câu hỏi thường gặp</Link>
        </div>
        <div className="footer-detail">
          <h3>Hẹn gặp tại Đà Lạt</h3>
          <p>
            <Icon name="pin" size={17} />
            Đà Lạt, Lâm Đồng, Việt Nam
          </p>
          <p>
            <Icon name="music" size={17} />
            Nơi những giai điệu ở lại
          </p>
          <span className="footer-demo">
            Dự án Lululola · Giao diện minh họa
          </span>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Lululola · Đồ án 4</span>
        <span>
          Made with music & a little love <Icon name="heart" size={13} />
        </span>
      </div>
    </footer>
  );
}
