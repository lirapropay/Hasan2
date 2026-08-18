import { Router } from "express";
import { requireSupabaseAuth } from "../middlewares/requireSupabaseAuth.js";
import {
  getUserSessions,
  deleteSession,
  deleteAllOtherSessions,
  makeSessionId,
} from "../services/sessionService.js";
import { generateQrLogin, redeemQrLogin } from "../services/qrLoginService.js";

const router = Router();

// POST /api/sessions/qr/generate — originator device creates a real, short-lived
// QR login token tied to its own access token (so it can be signed out on redeem)
router.post("/sessions/qr/generate", requireSupabaseAuth, async (req, res): Promise<void> => {
  const userId = req.supabaseUserId!;
  const email = req.supabaseUserEmail ?? "";
  const authHeader = req.headers.authorization!;
  const accessToken = authHeader.slice(7);
  if (!email) {
    res.status(400).json({ error: "لا يوجد بريد إلكتروني مرتبط بهذا الحساب" });
    return;
  }
  try {
    const { token, expiresAt } = await generateQrLogin(userId, email, accessToken);
    res.json({ token, expiresAt });
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode ?? 500;
    res.status(statusCode).json({ error: (err as Error).message });
  }
});

// POST /api/sessions/qr/redeem — scanning device exchanges the QR token for a
// real Supabase session, logging it into the originator's account. The
// originator device is signed out globally once redeemed.
router.post("/sessions/qr/redeem", async (req, res): Promise<void> => {
  const { token } = req.body as { token?: string };
  if (!token) {
    res.status(400).json({ error: "رمز غير صالح" });
    return;
  }
  try {
    const result = await redeemQrLogin(token);
    res.json(result);
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode ?? 500;
    res.status(statusCode).json({ error: (err as Error).message });
  }
});

// GET /api/sessions — return all sessions for the current user
// Uses X-Device-Id when available for accurate isCurrent computation
router.get("/sessions", requireSupabaseAuth, async (req, res): Promise<void> => {
  const userId = req.supabaseUserId!;
  const ua = (req.headers["user-agent"] as string | undefined) ?? "";
  const deviceId = req.headers["x-device-id"] as string | undefined;
  const currentId = makeSessionId(userId, deviceId ?? ua);
  try {
    const sessions = await getUserSessions(userId);
    res.json(
      sessions.map((s) => ({
        ...s,
        isCurrent: s.id === currentId,
      })),
    );
  } catch (err) {
    req.log.error({ err, userId }, "sessions_fetch_failed");
    res.status(500).json({ error: "Failed to load sessions" });
  }
});

// PUT /api/sessions/heartbeat — keeps lastSeenAt fresh every 5 minutes
// requireSupabaseAuth middleware already calls trackSession(userId, ip, ua, deviceId)
// so no additional trackSession call is needed here.
router.put("/sessions/heartbeat", requireSupabaseAuth, (_req, res): void => {
  res.json({ ok: true });
});

// DELETE /api/sessions/:sessionId — revoke a specific session
router.delete("/sessions/:sessionId", requireSupabaseAuth, async (req, res): Promise<void> => {
  const userId = req.supabaseUserId!;
  const { sessionId } = req.params as { sessionId: string };

  try {
    const sessions = await getUserSessions(userId);
    const owns = sessions.some((s) => s.id === sessionId);
    if (!owns) {
      res.status(403).json({ error: "Not your session" });
      return;
    }
    await deleteSession(sessionId);
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err, userId, sessionId }, "session_delete_failed");
    res.status(500).json({ error: "Failed to delete session" });
  }
});

// DELETE /api/sessions — revoke all other sessions (keep current)
router.delete("/sessions", requireSupabaseAuth, async (req, res): Promise<void> => {
  const userId = req.supabaseUserId!;
  const ua = (req.headers["user-agent"] as string | undefined) ?? "";
  const deviceId = req.headers["x-device-id"] as string | undefined;
  const currentId = makeSessionId(userId, deviceId ?? ua);
  try {
    await deleteAllOtherSessions(userId, currentId);
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err, userId }, "sessions_delete_all_failed");
    res.status(500).json({ error: "Failed to revoke sessions" });
  }
});

export default router;
