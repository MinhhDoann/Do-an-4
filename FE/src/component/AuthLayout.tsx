import type { ReactNode } from "react";
import { Link } from "react-router";
import Icon from "./Icon";

export default function AuthLayout({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main id="main" className="auth-page container">
      <section className="auth-story" aria-label="Hẹn nhau tại Lululola">
        <img src="/images/acoustic.jpg" alt="Sân khấu và ánh đèn trong một đêm nhạc" />
        <div className="auth-story-content">
          <span className="eyebrow"><Icon name="music" size={17} /> LULULOLA · ĐÀ LẠT</span>
          <h2>Một chiếc hẹn,<br />ngàn cảm xúc.</h2>
          <p>Hẹn bạn giữa những giai điệu và một chút thương của Đà Lạt.</p>
        </div>
      </section>
      <section className="auth-panel" aria-labelledby="auth-title">
        <Link to="/" className="auth-back">← Về trang chủ</Link>
        <span className="eyebrow">HẸN NHAU Ở LULULOLA</span>
        <h1 id="auth-title" tabIndex={-1}>{title}</h1>
        <p className="auth-intro">{intro}</p>
        {children}
      </section>
    </main>
  );
}
