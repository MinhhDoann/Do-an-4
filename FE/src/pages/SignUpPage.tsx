import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { returnPath } from "../utils/booking";
import { signUp } from "../api/auth";
import { useAuth } from "../auth/AuthContext";
import AuthLayout from "../component/AuthLayout";

const minPasswordLength = 8;

export default function SignUpPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = returnPath(state?.from);
  const seatIds = state?.seatIds;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (auth.user) return <Navigate to={from} replace state={{ seatIds }} />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError("");
    if ([...password].length < minPasswordLength || new TextEncoder().encode(password).length > 72) {
      setError(`Mật khẩu cần ít nhất ${minPasswordLength} ký tự và tối đa 72 byte UTF-8.`); return;
    }
    if (password !== confirmation) { setError("Mật khẩu nhập lại chưa khớp."); return; }
    setSubmitting(true);
    try {
      const user = await signUp({ name, email, phone, password });
      setPassword(""); setConfirmation("");
      navigate("/login", { replace: true, state: { registered: true, email: user.email, from, seatIds } });
    } catch (failure) {
      setError(failure instanceof Error && failure.name !== "TimeoutError" && failure.name !== "TypeError"
        ? failure.message : "Không kết nối được dịch vụ tài khoản. Vui lòng thử lại.");
    } finally { setSubmitting(false); }
  }

  return (
    <AuthLayout title="Bắt đầu chiếc hẹn." intro="Tạo tài khoản để đồng hành cùng những đêm nhạc tại Lululola.">
      <form className="auth-form" onSubmit={submit} aria-busy={submitting}>
        <label htmlFor="signup-name">Họ và tên</label>
        <input id="signup-name" name="name" autoComplete="name" required maxLength={100}
          value={name} onChange={(event) => setName(event.target.value)} disabled={submitting} />
        <label htmlFor="signup-email">Email</label>
        <input id="signup-email" name="email" type="email" autoComplete="email" required maxLength={254}
          value={email} onChange={(event) => setEmail(event.target.value)} disabled={submitting} />
        <label htmlFor="signup-phone">Số điện thoại <span className="auth-optional">(không bắt buộc)</span></label>
        <input id="signup-phone" name="phone" type="tel" autoComplete="tel" maxLength={20}
          value={phone} onChange={(event) => setPhone(event.target.value)} disabled={submitting} />
        <label htmlFor="signup-password">Mật khẩu</label>
        <input id="signup-password" name="password" type="password" autoComplete="new-password" required
          minLength={minPasswordLength} maxLength={72} aria-describedby="password-help" value={password}
          onChange={(event) => setPassword(event.target.value)} disabled={submitting} />
        <p id="password-help" className="auth-help">Ít nhất {minPasswordLength} ký tự, tối đa 72 byte UTF-8. Có thể dùng dấu cách và tiếng Việt.</p>
        <label htmlFor="signup-confirmation">Nhập lại mật khẩu</label>
        <input id="signup-confirmation" name="confirmation" type="password" autoComplete="new-password" required
          minLength={minPasswordLength} maxLength={72} value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)} disabled={submitting} />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" disabled={submitting || auth.loading}>
          {submitting ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
        </button>
      </form>
      <p className="auth-switch">Đã có tài khoản? <Link to="/login" state={{ from, seatIds }}>Đăng nhập</Link></p>
    </AuthLayout>
  );
}
