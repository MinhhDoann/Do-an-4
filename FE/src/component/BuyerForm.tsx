import { useState } from "react";
import type { FormEvent } from "react";
import type { AuthUser } from "../types";
import type { Buyer } from "../api/orders";

interface Props {
  user: AuthUser; disabled: boolean; submitting: boolean;
  onSubmit: (buyer: Buyer) => Promise<void>;
}

export default function BuyerForm({ user, disabled, submitting, onSubmit }: Props) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? "");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disabled) void onSubmit({ buyerName: name, email, phone });
  }
  return <form className="buyer-form auth-form" onSubmit={submit} aria-busy={submitting}>
    <h3>Thông tin người mua</h3>
    <label htmlFor="buyer-name">Họ và tên</label>
    <input id="buyer-name" autoComplete="name" required maxLength={100} value={name}
      onChange={event => setName(event.target.value)} disabled={submitting} />
    <label htmlFor="buyer-phone">Số điện thoại</label>
    <input id="buyer-phone" type="tel" autoComplete="tel" required maxLength={20} value={phone}
      onChange={event => setPhone(event.target.value)} disabled={submitting} />
    <label htmlFor="buyer-email">Email</label>
    <input id="buyer-email" type="email" autoComplete="email" required maxLength={254} value={email}
      onChange={event => setEmail(event.target.value)} disabled={submitting} />
    <button className="button booking-primary" disabled={disabled}>
      {submitting ? "Đang tạo đơn…" : "Giữ ghế 15 phút"}
    </button>
  </form>;
}
