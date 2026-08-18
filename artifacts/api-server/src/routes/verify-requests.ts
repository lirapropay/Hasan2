import { Router, type IRouter } from "express";
import {
  getAllVerifyRequests,
  addVerifyRequest,
  handleVerifyRequest,
  setVerifyStatusForUser,
  deleteVerifyRequest,
} from "../services/verifyService.js";
import { emitNotification, broadcastSSE } from "../services/notificationService.js";
import { getAutoNotifTemplates } from "./supabase-admin.js";
import { getAdminToken } from "../lib/adminToken.js";

const router: IRouter = Router();

// GET /api/admin/verify-requests — admin only
router.get("/admin/verify-requests", (req, res): void => {
  const token = req.headers["x-admin-token"];
  if (token !== getAdminToken()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json(getAllVerifyRequests());
});

// POST /api/admin/verify-requests — any user submits verification request
router.post("/admin/verify-requests", (req, res): void => {
  const { supabaseId, lphId, fullName, email } = req.body as {
    supabaseId: string;
    lphId: string;
    fullName: string;
    email: string;
  };
  if (!supabaseId) {
    res.status(400).json({ error: "supabaseId is required" });
    return;
  }
  try {
    const entry = addVerifyRequest({
      supabaseId,
      lphId: lphId || "",
      fullName: fullName || "",
      email: email || "",
    });
    res.json(entry);
  } catch (err) {
    req.log.error({ err, supabaseId }, "verify_request_add_failed");
    res.status(500).json({ error: "Failed to submit verification request" });
  }
});

// PATCH /api/admin/verify-requests/user/:supabaseId — admin directly sets user's verify status
// Must be registered BEFORE /:id to prevent Express treating "user" as an id param.
router.patch("/admin/verify-requests/user/:supabaseId", (req, res): void => {
  const token = req.headers["x-admin-token"];
  if (token !== getAdminToken()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { status, lphId, fullName, email, notifyTitle, notifyBody, notifyType, notifyCategory } = req.body as {
    status: "approved" | "rejected";
    lphId?: string;
    fullName?: string;
    email?: string;
    notifyTitle?: string; notifyBody?: string; notifyType?: string; notifyCategory?: string;
  };
  if (status !== "approved" && status !== "rejected") {
    res.status(400).json({ error: "status must be 'approved' or 'rejected'" });
    return;
  }
  const entry = setVerifyStatusForUser(req.params.supabaseId ?? "", status, { lphId, fullName, email });
  res.json({ success: true, entry });
  // Push profile_updated SSE so the user's profile page refetches immediately
  broadcastSSE("profile_updated", { userId: req.params.supabaseId }, req.params.supabaseId);
  // Emit notification server-side
  if (notifyTitle && notifyBody && req.params.supabaseId) {
    void emitNotification({
      title: notifyTitle,
      body: notifyBody,
      type: (notifyType ?? "info") as "info" | "success" | "warning" | "error",
      icon: "bell",
      recipientType: "user",
      targetUserId: req.params.supabaseId,
      actionUrl: "/app/profile",
      category: notifyCategory ?? "account",
      skipDedup: true,
    });
  }
});

// PATCH /api/admin/verify-requests/:id — admin approves or rejects
router.patch("/admin/verify-requests/:id", (req, res): void => {
  const token = req.headers["x-admin-token"];
  if (token !== getAdminToken()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { action } = req.body as { action: "approved" | "rejected" };
  if (action !== "approved" && action !== "rejected") {
    res.status(400).json({ error: "action must be 'approved' or 'rejected'" });
    return;
  }

  // Find the request before handling so we can get the supabaseId for push
  const all = getAllVerifyRequests();
  const entry = all.find((r) => r.id === (req.params.id ?? ""));
  const ok = handleVerifyRequest(req.params.id ?? "", action);
  res.json({ success: ok });

  // Notify the user AND trigger an immediate profile refetch via profile_updated SSE
  if (ok && entry?.supabaseId) {
    void getAutoNotifTemplates().then(tpl => emitNotification({
      title: action === "approved" ? tpl.verifyRequestApproved.title : tpl.verifyRequestRejected.title,
      body: action === "approved" ? tpl.verifyRequestApproved.body : tpl.verifyRequestRejected.body,
      type: action === "approved" ? "success" : "warning",
      icon: action === "approved" ? "check-circle" : "alert-triangle",
      recipientType: "user",
      targetUserId: entry.supabaseId,
      actionUrl: "/app/profile",
      category: "requests",
      skipDedup: true,
    })).catch(() => {});
    // Push a profile_updated SSE so the user's profile page refetches immediately
    // and picks up the new verifyRequestStatus (approved/rejected) without polling delay.
    broadcastSSE("profile_updated", { userId: entry.supabaseId }, entry.supabaseId);
  }
});

// DELETE /api/admin/verify-requests/:id — admin permanently removes a verify request
router.delete("/admin/verify-requests/:id", (req, res): void => {
  const token = req.headers["x-admin-token"];
  if (token !== getAdminToken()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const ok = deleteVerifyRequest(req.params.id ?? "");
  res.json({ success: ok });
});

export default router;
