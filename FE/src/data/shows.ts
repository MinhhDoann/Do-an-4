import type { FaqItem } from "../types";

export const faq: FaqItem[] = [
  {
    question: "Tôi có thể đặt vé như thế nào?",
    answer:
      "Mở chi tiết suất diễn, chọn tối đa 6 ghế trống rồi đăng nhập và kiểm tra thông tin người mua. Nhấn “Giữ ghế 15 phút” để tạo đơn.",
  },
  {
    question: "Ghế được giữ trong bao lâu?",
    answer:
      "Ghế được giữ 15 phút kể từ khi tạo đơn thành công. Bạn có thể xem thời gian còn lại trong đơn. Hệ thống ngừng nhận đơn mới trước giờ diễn 2 tiếng.",
  },
  {
    question: "Thanh toán và xác nhận vé ra sao?",
    answer:
      "Mã QR chỉ để minh họa, không chuyển tiền thật. Khi còn hạn giữ, bấm “Tôi đã thanh toán” để gửi yêu cầu. Quản trị viên sẽ kiểm tra trong vòng 24 giờ theo dự kiến. Bạn có thể hủy đơn trước khi gửi yêu cầu.",
  },
];
