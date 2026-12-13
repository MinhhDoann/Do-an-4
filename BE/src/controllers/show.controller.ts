import type { RequestHandler } from "express";
import { getShowSeats, getShowTime } from "../services/show.service.ts";
import { readId } from "./id.ts";

export const detail: RequestHandler = async (req, res) => {
  res.json(await getShowTime(readId(req.params.id)));
};

export const seats: RequestHandler = async (req, res) => {
  res.json(await getShowSeats(readId(req.params.id)));
};
