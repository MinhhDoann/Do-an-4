import { Pine } from "./Icon";
import { Link } from "react-router";

export default function Logo({ footer = false }: { footer?: boolean }) {
  return (
    <Link
      className={`logo ${footer ? "logo-light" : ""}`}
      to="/#home"
      aria-label="Lululola — Trang chủ"
    >
      <Pine />
      <span>
        lululola<span className="logo-dot">.</span>
      </span>
    </Link>
  );
}
