import { Pine } from "./Icon";

export default function Logo({ footer = false }: { footer?: boolean }) {
  return (
    <a
      className={`logo ${footer ? "logo-light" : ""}`}
      href="#home"
      aria-label="Lululola — Trang chủ"
    >
      <Pine />
      <span>
        lululola<span className="logo-dot">.</span>
      </span>
    </a>
  );
}
