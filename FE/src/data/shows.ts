import type { FaqItem } from "../types";

export const faq: FaqItem[] = [
  {
    question: "Tôi có thể đặt vé như thế nào?",
    answer:
      "Bạn sẽ đăng nhập, chọn chương trình, suất diễn và tối đa 6 ghế cho một đơn. Lịch diễn trên trang chủ lấy từ hệ thống; chức năng đăng nhập và đặt vé sẽ được bổ sung ở giai đoạn tiếp theo.",
  },
  {
    question: "Ghế được giữ trong bao lâu?",
    answer:
      "Theo quy trình dự kiến, ghế được giữ 15 phút sau khi tạo đơn. Bạn cần bấm “Tôi đã thanh toán” trước khi hết hạn. Hệ thống ngừng nhận đơn mới trước giờ diễn 2 tiếng.",
  },
  {
    question: "Thanh toán và xác nhận vé ra sao?",
    answer:
      "Bản demo sẽ hiển thị QR mẫu. Khi bạn báo đã thanh toán, đơn chuyển sang chờ admin kiểm tra, với mục tiêu xử lý trong 24 giờ. Sau khi được xác nhận, email biên nhận sẽ được gửi đến địa chỉ bạn đã nhập.",
  },
];
