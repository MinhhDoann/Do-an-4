import { useState } from "react";
import Icon from "./Icon";
import Logo from "./Logo";
import Modal from "./Modal";

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const navLinks = (
    <>
      <a href="#home" className="nav-home" onClick={() => setMenuOpen(false)}>
        Trang chủ
      </a>
      <a href="#shows" onClick={() => setMenuOpen(false)}>
        Lịch diễn
      </a>
      <a href="#space" onClick={() => setMenuOpen(false)}>
        Không gian
      </a>
      <a href="#faq" onClick={() => setMenuOpen(false)}>
        Hỏi đáp
      </a>
    </>
  );

  return (
    <>
      <div className="top-bar">
        <div className="container">
          <span>
            <Icon name="music" size={14} /> Một chút nhạc, một chút Đà Lạt.
          </span>
          <span className="demo-label">Bản giao diện mẫu</span>
        </div>
      </div>
      <header className="header">
        <div className="container header-inner">
          <Logo />
          <nav className="desktop-nav" aria-label="Điều hướng chính">
            {navLinks}
          </nav>
          <div className="header-actions">
            <button
              className="button login-button"
              onClick={() => setLoginOpen(true)}
            >
              <Icon name="user" size={18} />
              <span>Đăng nhập</span>
            </button>
            <button
              className="icon-button menu-button"
              aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <Icon name={menuOpen ? "close" : "menu"} />
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav
            id="mobile-nav"
            className="mobile-nav"
            aria-label="Điều hướng trên điện thoại"
          >
            {navLinks}
          </nav>
        )}
      </header>
      {loginOpen && (
        <Modal
          title="Thông tin đăng nhập"
          onClose={() => setLoginOpen(false)}
          className="info-modal"
        >
          <div className="info-modal-icon">
            <Icon name="user" size={30} />
          </div>
          <span className="eyebrow">MỘT CHIẾC HẸN SẮP TỚI</span>
          <h3>Hẹn bạn ở bước tiếp theo.</h3>
          <p>
            Trang chủ đã sẵn sàng để khám phá. Phần đăng nhập và đặt ghế đang
            chờ được xây dựng trong giai đoạn tiếp theo.
          </p>
          <button
            className="button button-primary"
            onClick={() => setLoginOpen(false)}
          >
            Khám phá trang chủ
          </button>
        </Modal>
      )}
    </>
  );
}
