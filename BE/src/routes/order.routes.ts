import { Router } from "express";
import { requireAuth } from "../middleware/auth.ts";
import { protectAuthRequest } from "../middleware/auth-security.ts";
import { create, detail, active } from "../controllers/order.controller.ts";

export const orderRoutes = Router();
orderRoutes.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
orderRoutes.use(requireAuth);
orderRoutes.post("/", protectAuthRequest, create);
orderRoutes.get("/active", active);
orderRoutes.get("/:id", detail);
