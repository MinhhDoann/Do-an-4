import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Order } from "../api/orders";
import { price } from "../utils/booking";

interface Props {
  order: Order;
  disabled: boolean;
  onAction: (action: "payment" | "void") => void;
}

export default function DemoPayment({ order, disabled, onAction }: Props) {
  const [confirming, setConfirming] = useState(false);
  const payload = `LULULOLA DEMO | ORDER #${order.orderId} | ${order.total} VND | NO TRANSFER`;
  return <section className="demo-payment" aria-label="Thanh toán minh họa">
    <div className="qr-info">
      <QRCodeSVG value={payload} size={160} level="M" marginSize={4} title={"QR minh họa đơn " + order.orderId} />
      <div>
        <span className="eyebrow">QR MINH HỌA</span>
        <h3>Đơn #{order.orderId} · {price(order.total)}</h3>
        <p>Không chuyển tiền thật. Quét mã chỉ để xem thông tin mẫu. Bấm “Tôi đã thanh toán” để gửi đơn cho quản trị viên kiểm tra.</p>
      </div>
    </div>
    {confirming ? <div className="void-confirm">
      <p role="alert">Hủy đơn #{order.orderId} và trả lại {order.seats.length} ghế đã chọn?</p>
      <div className="payment-actions">
        <button className="button button-outline" disabled={disabled} onClick={() => setConfirming(false)}>Giữ lại đơn</button>
        <button className="button danger-button" disabled={disabled} onClick={() => onAction("void")}>Xác nhận hủy</button>
      </div>
    </div> : <div className="payment-actions">
      <button className="button booking-primary" disabled={disabled} onClick={() => onAction("payment")}>Tôi đã thanh toán</button>
      <button className="button button-outline" disabled={disabled} onClick={() => setConfirming(true)}>Hủy đơn</button>
    </div>}
  </section>;
}
