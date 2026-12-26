import Header from "./component/Header";
import Footer from "./component/Footer";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import ShowPage from "./pages/ShowPage";
import SeatPage from "./pages/SeatPage";
import OrderPage from "./pages/OrderPage";
import ReviewPage from "./pages/admin/ReviewPage";
import { AuthProvider } from "./auth/AuthContext";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router";
import { useEffect } from "react";
import "./App.css";
import "./auth.css";
import "./booking.css";

function PageNavigation() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const title = pathname === "/login" ? "Đăng nhập" : pathname === "/sign-up" ? "Đăng ký"
      : pathname === "/admin/payments" ? "Duyệt thanh toán"
      : pathname.startsWith("/orders/") ? "Đơn của bạn" : pathname.endsWith("/seats") ? "Chọn ghế"
      : pathname.startsWith("/show-times/") ? "Chi tiết suất diễn" : "Âm nhạc tại Đà Lạt";
    document.title = `${title} · Lululola`;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else {
      window.scrollTo(0, 0);
      document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
    }
  }, [pathname, hash]);
  return null;
}

function AppContent() {
  return (
    <>
      <PageNavigation />
      <a className="skip-link" href="#main">
        Đến nội dung chính
      </a>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />
        <Route path="/show-times/:id" element={<ShowPage />} />
        <Route path="/show-times/:id/seats" element={<SeatPage />} />
        <Route path="/orders/:id" element={<OrderPage />} />
        <Route path="/admin/payments" element={<ReviewPage />} />
        <Route path="*" element={<main id="main" className="container section"><h1>Không tìm thấy trang.</h1><Link to="/">Về trang chủ</Link></main>} />
      </Routes>
      <Footer />
    </>
  );
}

export default function App() {
  return <BrowserRouter><AuthProvider><AppContent /></AuthProvider></BrowserRouter>;
}
