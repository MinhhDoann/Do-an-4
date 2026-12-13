import { Router } from "express";
import { detail, seats } from "../controllers/show.controller.ts";

export const showRoutes = Router();
showRoutes.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
showRoutes.get("/:id", detail);
showRoutes.get("/:id/seats", seats);
