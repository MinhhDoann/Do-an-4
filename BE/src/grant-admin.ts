import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "./db.ts";

// Operator-only CLI. Never mount this script as an HTTP route.
async function grant() {
  const args = process.argv.slice(2);
  const email = args[0]?.trim().toLowerCase();
  if (args.length !== 1 || !email || email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    console.error("Cách dùng trong thư mục BE: npm run admin:grant -- email@example.com");
    return false;
  }
  if (!["127.0.0.1", "localhost", "::1"].includes(process.env.DB_HOST || "127.0.0.1")) {
    console.error("Lệnh này chỉ hỗ trợ MySQL trên máy phát triển.");
    return false;
  }
  // The default MySQL collation ignores accents. Check the exact spelling as well.
  const [rows] = await db.execute<RowDataPacket[]>(
    "SELECT CAST(Id AS CHAR) AS id, Email, Role, Enabled FROM Users WHERE Email = ?", [email],
  );
  const user = rows[0];
  if (!user || user.Email !== email || user.Enabled !== 1) {
    console.error("Không tìm thấy tài khoản đang hoạt động có đúng email này. Hãy kiểm tra lại hoặc đăng ký trước.");
    return false;
  }
  if (user.Role === "ADMIN") {
    console.log("Tài khoản #" + user.id + " đã có quyền ADMIN.");
    return true;
  }
  const [result] = await db.execute<ResultSetHeader>(
    "UPDATE Users SET Role='ADMIN' WHERE Id=CAST(? AS SIGNED) AND BINARY Email=BINARY ? AND Enabled=1 AND Role='USER'",
    [user.id, email],
  );
  if (result.affectedRows !== 1) {
    console.error("Dữ liệu tài khoản đã thay đổi. Hãy kiểm tra lại trước khi cấp quyền.");
    return false;
  }
  console.log("Đã cấp quyền ADMIN cho tài khoản #" + user.id + ". Tải lại trang và mở /admin/payments.");
  return true;
}

try {
  if (!await grant()) process.exitCode = 1;
} catch {
  console.error("Không thể cấp quyền. Kiểm tra kết nối MySQL và quyền cập nhật Users.Role.");
  process.exitCode = 1;
} finally {
  await db.end();
}
