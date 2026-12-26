import { useState } from "react";
import { Link, useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext";
import Icon from "./Icon";
import Logo from "./Logo";

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const auth = useAuth();
  const { pathname } = useLocation();
  const navLinks = (
    <>
      <Link to="/#home" className={pathname === "/" ? "nav-home" : undefined} onClick={() => setMenuOpen(false)}>
        Trang chủ
      </Link>
      <Link to="/#shows" onClick={() => setMenuOpen(false)}>
        Lịch diễn
      </Link>
      <Link to="/#space" onClick={() => setMenuOpen(false)}>
        Không gian
      </Link>
      <Link to="/#faq" onClick={() => setMenuOpen(false)}>
        Hỏi đáp
      </Link>
      {auth.user?.role === "ADMIN" && <Link className="review-link" to="/admin/payments"
        onClick={() => setMenuOpen(false)} aria-current={pathname === "/admin/payments" ? "page" : undefined}>
        Duyệt thanh toán
      </Link>}
    </>
  );

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try { await auth.logout(); }
    catch { setLogoutError("Chưa đăng xuất được. Vui lòng kiểm tra kết nối và thử lại."); }
    finally { setLoggingOut(false); }
  }

  return (
    <>
      <div className="top-bar">
        <div className="container">
          <span>
            <Icon name="music" size={14} /> Một chút nhạc, một chút Đà Lạt.
          </span>
          <span className="demo-label">Đồ án Lululola</span>
        </div>
      </div>
      <header className="header">
        <div className="container header-inner">
          <Logo />
          <nav className="desktop-nav" aria-label="Điều hướng chính">
            {navLinks}
          </nav>
          <div className="header-actions">
            {auth.user ? (
              <>
                <span className="account-summary" title={auth.user.name}>
                  <span className="account-name">{auth.user.name}</span>
                  {auth.user.role === "ADMIN" && <span className="account-role">Quản trị viên</span>}
                </span>
                <button className="button login-button" onClick={() => { void logout(); }} disabled={loggingOut || auth.loading}>
                  {loggingOut ? "Đang thoát…" : "Đăng xuất"}
                </button>
              </>
            ) : auth.loading ? <span className="auth-checking" role="status">Đang kiểm tra phiên…</span> : (
              <Link className="button login-button" to="/login" onClick={() => setMenuOpen(false)}>
                <Icon name="user" size={18} /><span>Đăng nhập</span>
              </Link>
            )}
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
      {(auth.error || logoutError) && (
        <div className="auth-notice" role="alert">
          <span>{logoutError || auth.error}</span>
          {auth.error && <button type="button" disabled={auth.loading} onClick={() => { void auth.refresh(); }}>Thử lại</button>}
        </div>
      )}
    </>
  );
}
