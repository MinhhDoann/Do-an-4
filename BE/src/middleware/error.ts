import type { ErrorRequestHandler } from "express";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({ code: error.code, message: error.message });
    return;
  }
  const type = typeof error === "object" && error !== null && "type" in error
    ? error.type : undefined;
  if (type === "entity.parse.failed" || type === "entity.too.large") {
    res.status(type === "entity.too.large" ? 413 : 400).json({
      code: "INVALID_BODY", message: "Dữ liệu gửi lên không hợp lệ hoặc quá lớn.",
    });
    return;
  }
  // Do not log request bodies, passwords, cookies or raw database errors.
  console.error("API request failed. Check database availability and server configuration.");
  res.status(503).json({ code: "SERVICE_UNAVAILABLE", message: "Dịch vụ tạm thời không sẵn sàng. Vui lòng thử lại sau." });
};
