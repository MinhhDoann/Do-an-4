import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext";
import AuthLayout from "../component/AuthLayout";
import { returnPath } from "../utils/booking";

export default function LoginPage() {
  const auth = useAuth();
  const location = useLocation();
  const registered = location.state?.registered === true;
  const from = returnPath(location.state?.from);
  const seatIds = location.state?.seatIds;
  const [email, setEmail] = useState(typeof location.state?.email === "string" ? location.state.email : "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (auth.user) return <Navigate to={from} replace state={{ seatIds }} />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await auth.login(email, password);
      setPassword("");
    } catch (failure) {
      setError(failure instanceof Error && failure.name !== "TimeoutError" && failure.name !== "TypeError"
        ? failure.message : "Không kết nối được dịch vụ tài khoản. Vui lòng thử lại.");
    } finally { setSubmitting(false); }
  }

  return (
    <AuthLayout title="Chào bạn trở lại." intro="Đăng nhập để chuẩn bị cho những đêm nhạc sắp tới.">
      {registered && <p className="auth-success" role="status">Đăng ký thành công. Bạn có thể đăng nhập ngay.</p>}
      <form className="auth-form" onSubmit={submit} aria-busy={submitting}>
        <label htmlFor="login-email">Email</label>
        <input id="login-email" name="email" type="email" autoComplete="username" required maxLength={254}
          value={email} onChange={(event) => setEmail(event.target.value)} disabled={submitting} />
        <label htmlFor="login-password">Mật khẩu</label>
        <div className="auth-password">
          <input id="login-password" name="password" type={showPassword ? "text" : "password"}
            autoComplete="current-password" required maxLength={72} value={password}
            onChange={(event) => setPassword(event.target.value)} disabled={submitting} />
          <button type="button" onClick={() => setShowPassword(!showPassword)} aria-controls="login-password"
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>{showPassword ? "Ẩn" : "Hiện"}</button>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" disabled={submitting || auth.loading}>
          {submitting ? "Đang đăng nhập…" : "Đăng nhập"}
        </button>
      </form>
      <p className="auth-switch">Chưa có tài khoản? <Link to="/sign-up" state={{ from, seatIds }}>Đăng ký ngay</Link></p>
    </AuthLayout>
  );
}
