import { Router, type Request, type Response } from "express";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { emitNotification } from "../services/notificationService.js";
import { getAutoNotifTemplates } from "./supabase-admin.js";
import { logger } from "../lib/logger.js";
import { getAdminToken } from "../lib/adminToken.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const TICKETS_FILE = join(__dir, "../support-tickets.json");
const MESSAGES_FILE = join(__dir, "../support-messages.json");

interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  subject: string;
  status: "open" | "in_progress" | "closed";
  priority: "low" | "normal" | "high";
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  closedNote?: string;
  closedBy?: string;
  lastMessageAt: string;
  messageCount: number;
  unreadAdmin?: number;
}

interface TicketMessage {
  id: string;
  ticketId: string;
  role: "user" | "admin" | "bot";
  text: string;
  agentName?: string;
  agentBadge?: string;
  attachment?: { type: string; name: string; url?: string; duration?: number };
  createdAt: string;
  readByAdmin?: boolean;
  readByUser?: boolean;
}

function readTickets(): SupportTicket[] {
  try {
    if (!existsSync(TICKETS_FILE)) return [];
    return JSON.parse(readFileSync(TICKETS_FILE, "utf-8")) as SupportTicket[];
  } catch (err) {
    logger.warn({ err }, "support_tickets_read_failed");
    return [];
  }
}

function saveTickets(tickets: SupportTicket[]): void {
  try { writeFileSync(TICKETS_FILE, JSON.stringify(tickets, null, 2), "utf-8"); } catch (err) {
    logger.error({ err }, "support_tickets_write_failed");
  }
}

function readMessages(): Record<string, TicketMessage[]> {
  try {
    if (!existsSync(MESSAGES_FILE)) return {};
    return JSON.parse(readFileSync(MESSAGES_FILE, "utf-8")) as Record<string, TicketMessage[]>;
  } catch (err) {
    logger.warn({ err }, "support_messages_read_failed");
    return {};
  }
}

function saveMessages(data: Record<string, TicketMessage[]>): void {
  try { writeFileSync(MESSAGES_FILE, JSON.stringify(data, null, 2), "utf-8"); } catch (err) {
    logger.error({ err }, "support_messages_write_failed");
  }
}

function verifyAdmin(req: Request, res: Response): boolean {
  const token = req.headers["x-admin-token"];
  if (token !== getAdminToken()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

const router = Router();

// ── Create ticket (user) ──────────────────────────────────────────────────────
router.post("/support/tickets", async (req, res): Promise<void> => {
  const { userId, userName, userEmail, subject, firstMessage } = req.body as {
    userId: string; userName: string; userEmail?: string;
    subject: string; firstMessage?: string;
  };

  if (!userId || !subject) {
    res.status(400).json({ error: "userId and subject required" });
    return;
  }

  const tickets = readTickets();
  const existing = tickets.find(t => t.userId === userId && t.status !== "closed");
  if (existing) {
    res.status(409).json({ error: "already_open", ticketId: existing.id });
    return;
  }

  const now = new Date().toISOString();
  const ticketId = `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const ticket: SupportTicket = {
    id: ticketId,
    userId,
    userName,
    userEmail,
    subject: subject.slice(0, 200),
    status: "open",
    priority: "normal",
    createdAt: now,
    updatedAt: now,
    lastMessageAt: now,
    messageCount: firstMessage ? 1 : 0,
    unreadAdmin: firstMessage ? 1 : 0,
  };

  tickets.unshift(ticket);
  saveTickets(tickets.slice(0, 2000));

  if (firstMessage) {
    const messages = readMessages();
    if (!messages[ticketId]) messages[ticketId] = [];
    messages[ticketId].push({
      id: `msg-${Date.now()}`,
      ticketId,
      role: "user",
      text: firstMessage,
      createdAt: now,
      readByAdmin: false,
      readByUser: true,
    });
    saveMessages(messages);
  }

  res.status(201).json(ticket);
});

// ── List all tickets (admin) ──────────────────────────────────────────────────
router.get("/support/tickets", (req, res): void => {
  if (!verifyAdmin(req, res)) return;
  const tickets = readTickets();
  const status = req.query.status as string | undefined;
  const filtered = status ? tickets.filter(t => t.status === status) : tickets;
  res.json(filtered);
});

// ── Get user's own active ticket ──────────────────────────────────────────────
router.get("/support/my-ticket", (req, res): void => {
  const userId = req.query.userId as string;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }
  const tickets = readTickets();
  const ticket = tickets.find(t => t.userId === userId);
  if (!ticket) { res.json(null); return; }
  const messages = readMessages();
  res.json({ ticket, messages: messages[ticket.id] ?? [] });
});

// ── Get single ticket ─────────────────────────────────────────────────────────
router.get("/support/tickets/:id", (req, res): void => {
  const tickets = readTickets();
  const ticket = tickets.find(t => t.id === req.params.id);
  if (!ticket) { res.status(404).json({ error: "Not found" }); return; }

  const isAdmin = req.headers["x-admin-token"] === getAdminToken();
  const userId = req.query.userId as string | undefined;
  if (!isAdmin && ticket.userId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const messages = readMessages();
  res.json({ ticket, messages: messages[ticket.id] ?? [] });
});

// ── Get messages for a ticket ─────────────────────────────────────────────────
router.get("/support/tickets/:id/messages", (req, res): void => {
  const tickets = readTickets();
  const ticket = tickets.find(t => t.id === req.params.id);
  if (!ticket) { res.status(404).json({ error: "Not found" }); return; }

  const isAdmin = req.headers["x-admin-token"] === getAdminToken();
  const userId = req.query.userId as string | undefined;
  if (!isAdmin && ticket.userId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const messages = readMessages();
  res.json(messages[ticket.id] ?? []);
});

// ── Add message to ticket ─────────────────────────────────────────────────────
router.post("/support/tickets/:id/messages", async (req, res): Promise<void> => {
  const tickets = readTickets();
  const idx = tickets.findIndex(t => t.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: "Not found" }); return; }

  const ticket = tickets[idx]!;
  const isAdmin = req.headers["x-admin-token"] === getAdminToken();
  const { text, role, agentName, agentBadge, userId, attachment } = req.body as {
    text: string; role?: string; agentName?: string; agentBadge?: string;
    userId?: string;
    attachment?: { type: string; name: string; url?: string; duration?: number };
  };

  if (!text) { res.status(400).json({ error: "text required" }); return; }

  if (!isAdmin && ticket.userId !== userId) {
    res.status(403).json({ error: "Forbidden" }); return;
  }
  if (ticket.status === "closed" && !isAdmin) {
    res.status(400).json({ error: "Ticket is closed" }); return;
  }

  const actualRole: "user" | "admin" | "bot" = isAdmin ? ((role as "admin" | "bot") ?? "admin") : "user";
  const now = new Date().toISOString();

  const message: TicketMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ticketId: ticket.id,
    role: actualRole,
    text,
    ...(agentName ? { agentName } : {}),
    ...(agentBadge ? { agentBadge } : {}),
    ...(attachment ? { attachment } : {}),
    createdAt: now,
    readByAdmin: isAdmin,
    readByUser: !isAdmin,
  };

  const messages = readMessages();
  if (!messages[ticket.id]) messages[ticket.id] = [];
  messages[ticket.id].push(message);
  saveMessages(messages);

  tickets[idx] = {
    ...ticket,
    updatedAt: now,
    lastMessageAt: now,
    messageCount: messages[ticket.id].length,
    status: actualRole === "admin" && ticket.status === "open" ? "in_progress" : ticket.status,
    unreadAdmin: actualRole === "user" ? (ticket.unreadAdmin ?? 0) + 1 : 0,
  };
  saveTickets(tickets);

  res.status(201).json(message);

  if (isAdmin && ticket.userId) {
    // Also sync admin reply to conversation so user sees it in chat
    const convs = readConvs();
    const userConv = convs[ticket.userId];
    if (userConv) {
      (userConv.msgs as unknown[]).push({
        id: `ticket-reply-${Date.now()}`,
        role: "admin",
        text,
        timestamp: Date.now(),
        read: true,
        agentName: agentName ?? "فريق دعم LiraPro",
        agentBadge: agentBadge ?? "cyberpunk",
      });
      userConv.lastUpdated = Date.now();
      convs[ticket.userId] = userConv;
      saveConvs(convs);
    }

    getAutoNotifTemplates()
      .then(tpl =>
        emitNotification({
          title: tpl.supportReply.title,
          body: text.slice(0, 120) + (text.length > 120 ? "..." : ""),
          type: "info",
          icon: "message-circle",
          recipientType: "user",
          targetUserId: ticket.userId,
          actionUrl: "/app/support",
          sender: agentName ?? "فريق دعم LiraPro",
          category: "support",
          skipDedup: true,
        })
      )
      .catch(() => {});
  }
});

// ── Update ticket status (admin) ──────────────────────────────────────────────
router.patch("/support/tickets/:id", (req, res): void => {
  if (!verifyAdmin(req, res)) return;

  const tickets = readTickets();
  const idx = tickets.findIndex(t => t.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: "Not found" }); return; }

  const ticket = tickets[idx]!;
  const { status, priority, closedNote, closedBy } = req.body as {
    status?: string; priority?: string; closedNote?: string; closedBy?: string;
  };

  const now = new Date().toISOString();
  tickets[idx] = {
    ...ticket,
    ...(status ? { status: status as SupportTicket["status"] } : {}),
    ...(priority ? { priority: priority as SupportTicket["priority"] } : {}),
    ...(status === "closed" ? {
      closedAt: now,
      ...(closedNote ? { closedNote } : {}),
      ...(closedBy ? { closedBy } : {}),
    } : {}),
    updatedAt: now,
    unreadAdmin: 0,
  };
  saveTickets(tickets);

  if (status === "closed") {
    const closeText = closedNote
      ? `تم إغلاق التذكرة · ${closedNote}`
      : "تم إغلاق تذكرة الدعم. شكراً لتواصلك مع فريق LiraPro.";

    // Add closure message to ticket messages
    const messages = readMessages();
    if (!messages[ticket.id]) messages[ticket.id] = [];
    messages[ticket.id].push({
      id: `sys-close-${Date.now()}`,
      ticketId: ticket.id,
      role: "admin",
      text: closeText,
      agentName: closedBy || "فريق دعم LiraPro",
      agentBadge: "cyberpunk",
      createdAt: now,
      readByAdmin: true,
      readByUser: false,
    });
    saveMessages(messages);

    // Sync closure message to conversation so user sees it in chat
    const convs = readConvs();
    const userConv = convs[ticket.userId];
    if (userConv) {
      (userConv.msgs as unknown[]).push({
        id: `sys-close-${Date.now()}`,
        role: "admin",
        text: closeText,
        timestamp: Date.now(),
        read: true,
        agentName: closedBy || "فريق دعم LiraPro",
        agentBadge: "cyberpunk",
      });
      userConv.closedAt = Date.now();
      userConv.lastUpdated = Date.now();
      convs[ticket.userId] = userConv;
      saveConvs(convs);
    }

    // Notify user about ticket closure
    emitNotification({
      title: "تم إغلاق تذكرة الدعم",
      body: closeText,
      type: "info",
      icon: "check-circle",
      recipientType: "user",
      targetUserId: ticket.userId,
      actionUrl: "/app/support",
      sender: closedBy || "فريق دعم LiraPro",
      category: "support",
      skipDedup: true,
    }).catch(() => {});
  }

  res.json(tickets[idx]);
});

// ── Delete ticket (admin) ─────────────────────────────────────────────────────
router.delete("/support/tickets/:id", (req, res): void => {
  if (!verifyAdmin(req, res)) return;
  const id = req.params.id!;
  const remaining = readTickets().filter(t => t.id !== id);
  saveTickets(remaining);
  const messages = readMessages();
  delete messages[id];
  saveMessages(messages);
  res.json({ success: true });
});

// ── Bulk delete tickets (admin) ───────────────────────────────────────────────
router.post("/support/tickets/bulk-delete", (req, res): void => {
  if (!verifyAdmin(req, res)) return;
  const { ids } = req.body as { ids: string[] };
  if (!Array.isArray(ids)) { res.status(400).json({ error: "ids array required" }); return; }
  const toDelete = new Set(ids);
  const remaining = readTickets().filter(t => !toDelete.has(t.id));
  saveTickets(remaining);
  const messages = readMessages();
  ids.forEach(id => delete messages[id]);
  saveMessages(messages);
  res.json({ success: true, deleted: ids.length });
});

// ─────────────────────────────────────────────────────────────────────────────
// Support Conversation Sync (server-side storage for cross-device access)
// ─────────────────────────────────────────────────────────────────────────────

const CONVS_FILE = join(__dir, "../support-convs.json");

interface StoredMsg {
  id: string;
  timestamp?: number;
  [key: string]: unknown;
}

interface StoredConv {
  userId: string;
  userName?: string;
  msgs: StoredMsg[];
  closedAt?: number;
  lastUpdated: number;
}

function readConvs(): Record<string, StoredConv> {
  try {
    if (!existsSync(CONVS_FILE)) return {};
    return JSON.parse(readFileSync(CONVS_FILE, "utf-8")) as Record<string, StoredConv>;
  } catch (err) {
    logger.warn({ err }, "support_convs_read_failed");
    return {};
  }
}

function saveConvs(data: Record<string, StoredConv>): void {
  try { writeFileSync(CONVS_FILE, JSON.stringify(data), "utf-8"); } catch (err) {
    logger.error({ err }, "support_convs_write_failed");
  }
}

// POST /support/convs/sync — user or admin syncs a conversation to server
router.post("/support/convs/sync", (req, res): void => {
  const { _notifyUser, ...conv } = req.body as StoredConv & { _notifyUser?: boolean };
  if (!conv?.userId) { res.status(400).json({ error: "userId required" }); return; }
  // Limit userId to safe characters (UUID, guest-xxx, or supabase UUID format)
  if (!/^[\w-]{4,64}$/.test(conv.userId)) { res.status(400).json({ error: "invalid userId" }); return; }

  const isAdmin = req.headers["x-admin-token"] === getAdminToken();

  const convs = readConvs();
  const existing = convs[conv.userId];

  // Merge messages by ID — never drop messages from either side
  const existingMsgs: StoredMsg[] = Array.isArray(existing?.msgs) ? existing.msgs : [];
  const incomingMsgs: StoredMsg[] = Array.isArray(conv.msgs) ? conv.msgs : [];
  const byId = new Map<string, StoredMsg>();
  for (const m of existingMsgs) byId.set(m.id, m);
  for (const m of incomingMsgs) byId.set(m.id, m); // incoming wins on same ID
  const merged = Array.from(byId.values())
    .sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0))
    .slice(-500);

  convs[conv.userId] = {
    userId: conv.userId,
    userName: conv.userName ?? existing?.userName,
    msgs: merged,
    closedAt: conv.closedAt ?? existing?.closedAt,
    lastUpdated: Math.max(conv.lastUpdated ?? 0, existing?.lastUpdated ?? 0, Date.now()),
  };
  saveConvs(convs);

  res.json({ ok: true });

  // Fire notification server-side — exactly like ticket close (pure emitNotification call)
  if (isAdmin && _notifyUser && conv.userId && !conv.userId.startsWith("guest-")) {
    emitNotification({
      title: "رد من فريق الدعم",
      body: "تم الرد عليك من قبل فريق الدعم",
      type: "info",
      icon: "message-circle",
      recipientType: "user",
      targetUserId: conv.userId,
      actionUrl: "/app/support",
      sender: "فريق دعم LiraPro",
      category: "support",
      skipDedup: true,
    }).catch(() => {});
  }
});

// GET /support/convs — admin: list all synced conversations
router.get("/support/convs", (req, res): void => {
  if (!verifyAdmin(req, res)) return;
  const convs = readConvs();
  const list = Object.values(convs).sort((a, b) => (b.lastUpdated ?? 0) - (a.lastUpdated ?? 0));
  res.json(list);
});

// DELETE /support/convs/:userId — admin: permanently delete a conversation
router.delete("/support/convs/:userId", (req, res): void => {
  if (!verifyAdmin(req, res)) return;
  const { userId } = req.params;
  if (!userId || !/^[\w-]{4,64}$/.test(userId)) { res.status(400).json({ error: "invalid userId" }); return; }
  const convs = readConvs();
  if (convs[userId]) {
    delete convs[userId];
    saveConvs(convs);
  }
  res.json({ ok: true });
});

// GET /support/convs/my?userId=xxx — user: fetch own conversation from server
router.get("/support/convs/my", (req, res): void => {
  const userId = req.query.userId as string;
  if (!userId || !/^[\w-]{4,64}$/.test(userId)) {
    res.status(400).json({ error: "userId required" }); return;
  }
  const convs = readConvs();
  const conv = convs[userId] ?? null;
  res.json(conv);
});

// ── Mark messages as read ─────────────────────────────────────────────────────
router.post("/support/tickets/:id/read", (req, res): void => {
  const isAdmin = req.headers["x-admin-token"] === getAdminToken();
  const { userId } = req.body as { userId?: string };

  const tickets = readTickets();
  const idx = tickets.findIndex(t => t.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: "Not found" }); return; }

  const ticket = tickets[idx]!;
  if (!isAdmin && ticket.userId !== userId) {
    res.status(403).json({ error: "Forbidden" }); return;
  }

  const messages = readMessages();
  const ticketMsgs = messages[ticket.id] ?? [];
  ticketMsgs.forEach(m => {
    if (isAdmin && m.role === "user") m.readByAdmin = true;
    if (!isAdmin && m.role === "admin") m.readByUser = true;
  });
  messages[ticket.id] = ticketMsgs;
  saveMessages(messages);

  if (isAdmin) {
    tickets[idx] = { ...ticket, unreadAdmin: 0 };
    saveTickets(tickets);
  }

  res.json({ success: true });
});

export default router;
