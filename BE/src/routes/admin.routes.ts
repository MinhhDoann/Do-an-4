import { Router } from "express";
import { requireAuth } from "../middleware/auth.ts";
import { requireAdmin } from "../middleware/admin.ts";
import { protectAuthRequest } from "../middleware/auth-security.ts";
import { listWaiting, reviewPayment } from "../controllers/payment.controller.ts";

export const adminRoutes = Router();
adminRoutes.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
adminRoutes.use(requireAuth, requireAdmin);
adminRoutes.get("/payments", listWaiting);
adminRoutes.post("/orders/:id/payment-check", protectAuthRequest, reviewPayment);
