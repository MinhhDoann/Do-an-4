import { Router } from "express";
import * as auth from "../controllers/auth.controller.ts";
import { requireAuth } from "../middleware/auth.ts";
import { createAuthRateLimit, protectAuthRequest } from "../middleware/auth-security.ts";

export const authRoutes = Router();
authRoutes.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
authRoutes.use(protectAuthRequest);
const rateLimit = createAuthRateLimit();
authRoutes.post("/sign-up", rateLimit, auth.signUp);
authRoutes.post("/login", rateLimit, auth.login);
authRoutes.post("/logout", auth.logout);
authRoutes.get("/me", requireAuth, auth.me);
