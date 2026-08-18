import { Router, type IRouter } from "express";
import { GetRateHistoryQueryParams, GetRateHistoryResponse } from "@workspace/api-zod";
import { getRateHistory, type HistoryPeriod } from "../services/rateSnapshotService.js";

const router: IRouter = Router();

router.get("/rate-history", async (req, res): Promise<void> => {
  const parsed = GetRateHistoryQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { symbol, period } = parsed.data;

  try {
    const points = await getRateHistory(symbol, period as HistoryPeriod);
    const response = GetRateHistoryResponse.parse({ symbol, period, points });
    res.json(response);
  } catch (err) {
    req.log.error({ err, symbol, period }, "Failed to fetch rate history");
    res.status(500).json({ error: "Failed to fetch rate history" });
  }
});

export default router;
