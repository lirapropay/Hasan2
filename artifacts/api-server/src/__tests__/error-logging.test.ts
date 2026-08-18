/**
 * Error-logging integration tests
 *
 * Verifies that req.log.error is called whenever a route's error path is hit,
 * so structured error logging regressions are caught in CI before deployment.
 *
 * Routes covered: supabase-admin, supabase-alerts, sessions, wallet.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import request from "supertest";

// ── Hoisted mock references (must be defined before vi.mock calls) ────────────
const mocks = vi.hoisted(() => {
  /**
   * Creates a fluent Supabase query-builder chain that resolves (as a thenable)
   * to `result`. Every builder method (select, eq, order, …) returns the same
   * chain so chained calls like `.select().eq().order()` all work.
   * `.single()` and `.maybeSingle()` return the result as a direct Promise.
   */
  function makeChain(result: { data?: unknown; error?: unknown; count?: number | null } = {}) {
    const resolved = { data: null, error: null, count: null, ...result };
    const chain: Record<string, unknown> = {};

    for (const m of [
      "select", "eq", "neq", "order", "delete", "in", "gt", "gte", "lt",
      "lte", "update", "insert", "not", "is", "filter", "limit", "range",
    ]) {
      chain[m] = () => chain;
    }

    // upsert returns a direct Promise (not the chain)
    chain["upsert"] = () => Promise.resolve({ error: null });

    // terminal operations
    chain["single"]      = () => Promise.resolve(resolved);
    chain["maybeSingle"] = () => Promise.resolve(resolved);

    // Make chain itself awaitable (Supabase v2 query builders are thenables)
    chain["then"]  = (res: unknown, rej: unknown) =>
      Promise.resolve(resolved).then(res as never, rej as never);
    chain["catch"] = (fn: unknown) => Promise.resolve(resolved).catch(fn as never);

    return chain;
  }

  /**
   * Creates a chain whose terminal resolution (or upsert) REJECTS.
   * Use this to trigger try/catch error paths inside route handlers.
   */
  function makeFailChain(err = new Error("DB connection failed")) {
    const chain: Record<string, unknown> = {};

    for (const m of [
      "select", "eq", "neq", "order", "delete", "in", "gt", "gte", "lt",
      "lte", "update", "insert", "not", "is", "filter", "limit", "range",
    ]) {
      chain[m] = () => chain;
    }

    chain["upsert"]      = () => Promise.reject(err);
    chain["single"]      = () => Promise.reject(err);
    chain["maybeSingle"] = () => Promise.reject(err);
    chain["then"]  = (res: unknown, rej: unknown) =>
      Promise.reject(err).then(res as never, rej as never);
    chain["catch"] = (fn: unknown) => Promise.reject(err).catch(fn as never);

    return chain;
  }

  return {
    makeChain,
    makeFailChain,

    // supabase-admin.js
    mockFrom:          vi.fn((_table: string) => makeChain()),
    mockAuthAdmin:     { updateUserById: vi.fn().mockResolvedValue({}) },
    mockVerifyToken:   vi.fn().mockResolvedValue({ id: "user-123", email: "test@example.com" }),

    // sessionService.js
    mockGetUserSessions:        vi.fn(),
    mockDeleteSession:          vi.fn(),
    mockDeleteAllOtherSessions: vi.fn(),
    mockGetAllSessions:         vi.fn().mockResolvedValue({}),
    mockMakeSessionId:          vi.fn().mockReturnValue("session-abc"),
    mockTrackSession:           vi.fn(),

    // notificationService.js
    mockEmitNotification: vi.fn(),
    mockBroadcastSSE:     vi.fn(),

    // visitService.js
    mockIncrementVisit: vi.fn().mockReturnValue({ total: 1, today: 1 }),
    mockGetVisitStats:  vi.fn().mockReturnValue({ total: 1, today: 1 }),

    // rateOverridesService.js
    mockGetAllOverrides:   vi.fn().mockResolvedValue([]),
    mockSetOverride:       vi.fn(),
    mockDeleteOverride:    vi.fn(),
    mockClearAllOverrides: vi.fn(),

    // resolveAdminActor.js
    mockResolveAdminActor: vi.fn().mockResolvedValue("admin"),

    // qrLoginService.js
    mockGenerateQrLogin: vi.fn(),
    mockRedeemQrLogin:   vi.fn(),

    // @workspace/db
    mockDbSelectFrom: vi.fn().mockResolvedValue([]),
    mockDbDeleteWhere: vi.fn().mockResolvedValue(undefined),
  };
});

// ── Module mocks ──────────────────────────────────────────────────────────────

vi.mock("../lib/supabase-admin.js", () => ({
  supabaseAdmin: {
    from:  (table: string) => mocks.mockFrom(table),
    auth:  { admin: mocks.mockAuthAdmin },
  },
  verifySupabaseToken: (token: string) => mocks.mockVerifyToken(token),
  requireSupabaseAdmin: vi.fn(),
}));

vi.mock("@workspace/db", () => ({
  db: {
    select: () => ({ from: () => mocks.mockDbSelectFrom() }),
    delete: () => ({ where: () => mocks.mockDbDeleteWhere() }),
  },
  usersTable:            { supabaseId: "supabase_id" },
  pushSubscriptionsTable: { userId: "user_id" },
  eq: vi.fn((_col: unknown, _val: unknown) => "eq-clause"),
}));

vi.mock("../services/sessionService.js", () => ({
  getUserSessions:        (...args: unknown[]) => mocks.mockGetUserSessions(...args),
  deleteSession:          (...args: unknown[]) => mocks.mockDeleteSession(...args),
  deleteAllOtherSessions: (...args: unknown[]) => mocks.mockDeleteAllOtherSessions(...args),
  getAllSessions:          (...args: unknown[]) => mocks.mockGetAllSessions(...args),
  makeSessionId:          (...args: unknown[]) => mocks.mockMakeSessionId(...args),
  trackSession:           (...args: unknown[]) => mocks.mockTrackSession(...args),
}));

vi.mock("../services/notificationService.js", () => ({
  emitNotification: (...args: unknown[]) => mocks.mockEmitNotification(...args),
  broadcastSSE:     (...args: unknown[]) => mocks.mockBroadcastSSE(...args),
}));

vi.mock("../services/visitService.js", () => ({
  incrementVisit: (...args: unknown[]) => mocks.mockIncrementVisit(...args),
  getVisitStats:  (...args: unknown[]) => mocks.mockGetVisitStats(...args),
}));

vi.mock("../services/rateOverridesService.js", () => ({
  getAllOverrides:   (...args: unknown[]) => mocks.mockGetAllOverrides(...args),
  setOverride:      (...args: unknown[]) => mocks.mockSetOverride(...args),
  deleteOverride:   (...args: unknown[]) => mocks.mockDeleteOverride(...args),
  clearAllOverrides: (...args: unknown[]) => mocks.mockClearAllOverrides(...args),
}));

vi.mock("../lib/resolveAdminActor.js", () => ({
  resolveAdminActor: (...args: unknown[]) => mocks.mockResolveAdminActor(...args),
}));

vi.mock("../services/qrLoginService.js", () => ({
  generateQrLogin: (...args: unknown[]) => mocks.mockGenerateQrLogin(...args),
  redeemQrLogin:   (...args: unknown[]) => mocks.mockRedeemQrLogin(...args),
}));

// Silence the pino logger used at module level (req.log is separate — injected per test)
vi.mock("../lib/logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

// Always pass requireSupabaseAuth by injecting a fake user
vi.mock("../middlewares/requireSupabaseAuth.js", () => ({
  requireSupabaseAuth: (req: Request, _res: Response, next: NextFunction) => {
    req.supabaseUserId    = "user-123";
    req.supabaseUserEmail = "test@example.com";
    next();
  },
}));

// ── Lazy route imports (after mocks are in place) ─────────────────────────────
// We use dynamic import() inside each describe block so Vitest's mock hoisting
// applies before the modules are evaluated.

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Creates a minimal Express app with req.log injected as a spy. */
function makeApp(logSpy: Record<string, ReturnType<typeof vi.fn>>) {
  const app = express();
  app.use(express.json());
  // Inject structured logger spy so routes can call req.log.error(...)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.use((req: Request, _res: Response, next: NextFunction) => {
    // Cast to any: the spy satisfies the subset of pino.Logger used by routes
    // (error/warn/info) without needing to implement the full interface.
    (req as any).log = logSpy; // eslint-disable-line @typescript-eslint/no-unsafe-member-access
    next();
  });
  return app;
}

// A known test token injected into process.env before each module import.
// The routes read process.env.ADMIN_TOKEN at module-load time, so we must
// set this before the dynamic import() in each beforeEach.
const TEST_ADMIN_TOKEN = "TEST_ADMIN_TOKEN_VITEST";

// ─────────────────────────────────────────────────────────────────────────────
// supabase-admin route tests
// ─────────────────────────────────────────────────────────────────────────────

describe("supabase-admin route — error logging", () => {
  let logSpy: Record<string, ReturnType<typeof vi.fn>>;
  let app: ReturnType<typeof express>;
  let originalAdminToken: string | undefined;

  beforeEach(async () => {
    vi.resetModules();       // fresh module cache → routes re-read process.env
    vi.clearAllMocks();
    logSpy = { error: vi.fn(), warn: vi.fn(), info: vi.fn() };

    // Override ADMIN_TOKEN before the module loads so verifyAdmin accepts our test token
    originalAdminToken = process.env.ADMIN_TOKEN;
    process.env.ADMIN_TOKEN = TEST_ADMIN_TOKEN;

    const { default: adminRouter } = await import("../routes/supabase-admin.js");
    app = makeApp(logSpy);
    app.use("/api", adminRouter);
  });

  afterEach(() => {
    process.env.ADMIN_TOKEN = originalAdminToken;
  });

  it("GET /admin/stats — calls req.log.error and returns 500 when supabase throws", async () => {
    // Make supabaseAdmin.from() throw synchronously so Promise.all rejects
    mocks.mockFrom.mockImplementation(() => {
      throw new Error("connection refused");
    });

    const res = await request(app)
      .get("/api/admin/stats")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: Error }, string];
    expect(logArg.err).toBeInstanceOf(Error);
    expect(msg).toBe("admin_stats_fetch_failed");
  });

  it("GET /admin/users — calls req.log.error and returns 500 when supabase throws", async () => {
    mocks.mockFrom.mockImplementation(() => {
      throw new Error("timeout");
    });

    const res = await request(app)
      .get("/api/admin/users")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: Error }, string];
    expect(logArg.err).toBeInstanceOf(Error);
    expect(msg).toBe("admin_users_fetch_failed");
  });

  it("DELETE /admin/users/:userId — calls req.log.error and returns 500 when main upsert rejects", async () => {
    const dbErr = new Error("upsert failed");
    mocks.mockFrom.mockReturnValue(
      // upsert rejects → caught by the outer try/catch
      mocks.makeFailChain(dbErr),
    );

    const res = await request(app)
      .delete("/api/admin/users/user-abc")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    const outerCall = calls.find(([, msg]) => msg === "admin_permanent_delete_failed");
    expect(outerCall).toBeDefined();
  });

  // ── Mutation route DB-failure tests ─────────────────────────────────────────

  it("POST /admin/users/:userId/ban — returns 500 + logs admin_ban_failed when upsert rejects", async () => {
    mocks.mockFrom.mockReturnValue(mocks.makeFailChain(new Error("DB connection refused")));

    const res = await request(app)
      .post("/api/admin/users/user-abc/ban")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({ reason: "spam" });

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    const hit = calls.find(([, msg]) => msg === "admin_ban_failed");
    expect(hit).toBeDefined();
    expect((hit![0] as { err: Error }).err).toBeInstanceOf(Error);
  });

  it("POST /admin/users/:userId/ban — returns 500 + logs admin_ban_failed when upsert resolves with error", async () => {
    const errChain = mocks.makeChain();
    // Override upsert to resolve with an error object (PostgREST error style)
    (errChain as Record<string, unknown>)["upsert"] = () =>
      Promise.resolve({ error: { message: "relation not found", code: "42P01" } });
    mocks.mockFrom.mockReturnValue(errChain);

    const res = await request(app)
      .post("/api/admin/users/user-abc/ban")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({});

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_ban_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/unban — returns 500 + logs admin_unban_failed when upsert rejects", async () => {
    mocks.mockFrom.mockReturnValue(mocks.makeFailChain(new Error("timeout")));

    const res = await request(app)
      .post("/api/admin/users/user-abc/unban")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_unban_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/unban — returns 500 + logs admin_unban_failed when upsert resolves with error", async () => {
    const errChain = mocks.makeChain();
    (errChain as Record<string, unknown>)["upsert"] = () =>
      Promise.resolve({ error: { message: "write conflict" } });
    mocks.mockFrom.mockReturnValue(errChain);

    const res = await request(app)
      .post("/api/admin/users/user-abc/unban")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_unban_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/restrict — returns 500 + logs admin_restrict_failed when upsert rejects", async () => {
    mocks.mockFrom.mockReturnValue(mocks.makeFailChain(new Error("connection lost")));

    const res = await request(app)
      .post("/api/admin/users/user-abc/restrict")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({ reason: "abuse", days: 3 });

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_restrict_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/restrict — returns 500 + logs admin_restrict_failed when upsert resolves with error", async () => {
    const errChain = mocks.makeChain();
    (errChain as Record<string, unknown>)["upsert"] = () =>
      Promise.resolve({ error: { message: "constraint violation" } });
    mocks.mockFrom.mockReturnValue(errChain);

    const res = await request(app)
      .post("/api/admin/users/user-abc/restrict")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({ days: 7 });

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_restrict_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/unrestrict — returns 500 + logs admin_unrestrict_failed when upsert rejects", async () => {
    mocks.mockFrom.mockReturnValue(mocks.makeFailChain(new Error("network error")));

    const res = await request(app)
      .post("/api/admin/users/user-abc/unrestrict")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_unrestrict_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/unrestrict — returns 500 + logs admin_unrestrict_failed when upsert resolves with error", async () => {
    const errChain = mocks.makeChain();
    (errChain as Record<string, unknown>)["upsert"] = () =>
      Promise.resolve({ error: { message: "DB unavailable" } });
    mocks.mockFrom.mockReturnValue(errChain);

    const res = await request(app)
      .post("/api/admin/users/user-abc/unrestrict")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_unrestrict_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/soft-delete — returns 500 + logs admin_soft_delete_failed when upsert rejects", async () => {
    mocks.mockFrom.mockReturnValue(mocks.makeFailChain(new Error("disk full")));

    const res = await request(app)
      .post("/api/admin/users/user-abc/soft-delete")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({ reason: "violations" });

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_soft_delete_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/soft-delete — returns 500 + logs admin_soft_delete_failed when upsert resolves with error", async () => {
    const errChain = mocks.makeChain();
    (errChain as Record<string, unknown>)["upsert"] = () =>
      Promise.resolve({ error: { message: "foreign key violation" } });
    mocks.mockFrom.mockReturnValue(errChain);

    const res = await request(app)
      .post("/api/admin/users/user-abc/soft-delete")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({});

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_soft_delete_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/undelete — returns 500 + logs admin_undelete_failed when upsert rejects", async () => {
    mocks.mockFrom.mockReturnValue(mocks.makeFailChain(new Error("transaction aborted")));

    const res = await request(app)
      .post("/api/admin/users/user-abc/undelete")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_undelete_failed")).toBe(true);
  });

  it("POST /admin/users/:userId/undelete — returns 500 + logs admin_undelete_failed when upsert resolves with error", async () => {
    const errChain = mocks.makeChain();
    (errChain as Record<string, unknown>)["upsert"] = () =>
      Promise.resolve({ error: { message: "row locked" } });
    mocks.mockFrom.mockReturnValue(errChain);

    const res = await request(app)
      .post("/api/admin/users/user-abc/undelete")
      .set("x-admin-token", TEST_ADMIN_TOKEN);

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_undelete_failed")).toBe(true);
  });

  it("PATCH /admin/users/:userId — returns 500 + logs admin_patch_user_failed when update rejects", async () => {
    // PATCH uses .update().eq() — use makeFailChain whose `then` rejects
    mocks.mockFrom.mockReturnValue(mocks.makeFailChain(new Error("read-only replica")));

    const res = await request(app)
      .patch("/api/admin/users/user-abc")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({ firstName: "Ali" });

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_patch_user_failed")).toBe(true);
  });

  it("PATCH /admin/users/:userId — returns 500 + logs admin_patch_user_failed when update resolves with error", async () => {
    // PATCH uses .update().eq() chain — make the chain resolve (thenable) with error
    const errChain = mocks.makeChain({ data: null, error: { message: "permission denied" } });
    mocks.mockFrom.mockReturnValue(errChain);

    const res = await request(app)
      .patch("/api/admin/users/user-abc")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({ phone: "+963999000" });

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ error: expect.any(String) });
    expect(logSpy.error).toHaveBeenCalled();
    const calls = logSpy.error.mock.calls as Array<[unknown, string]>;
    expect(calls.some(([, msg]) => msg === "admin_patch_user_failed")).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// supabase-alerts route tests
// ─────────────────────────────────────────────────────────────────────────────

describe("supabase-alerts route — error logging", () => {
  let logSpy: Record<string, ReturnType<typeof vi.fn>>;
  let app: ReturnType<typeof express>;

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    logSpy = { error: vi.fn(), warn: vi.fn(), info: vi.fn() };

    const { default: alertsRouter } = await import("../routes/supabase-alerts.js");
    app = makeApp(logSpy);
    app.use("/api", alertsRouter);
  });

  it("GET /v2/alerts — calls req.log.error and returns 500 when supabase returns an error", async () => {
    // This route checks `if (error)` rather than using try/catch, so we must
    // return { error: {...} } from the chain rather than reject/throw.
    mocks.mockFrom.mockReturnValue(
      mocks.makeChain({ data: null, error: { message: "relation not found", code: "42P01" } }),
    );

    const res = await request(app)
      .get("/api/v2/alerts")
      .set("Authorization", "Bearer fake-token");

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: unknown; userId: string }, string];
    expect(logArg.err).toBeDefined();
    expect(logArg.userId).toBe("user-123");
    expect(msg).toBe("alerts_fetch_failed");
  });

  it("POST /v2/alerts — calls req.log.error and returns 500 when insert returns an error", async () => {
    // First call: profile check → profile_completed: true
    mocks.mockFrom
      .mockReturnValueOnce(
        mocks.makeChain({ data: { profile_completed: true }, error: null }),
      )
      // Second call: insert → returns error
      .mockReturnValueOnce(
        mocks.makeChain({ data: null, error: { message: "insert failed", code: "23505" } }),
      );

    const res = await request(app)
      .post("/api/v2/alerts")
      .set("Authorization", "Bearer fake-token")
      .send({ code: "USD", type: "buy", target_price: 15000 });

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: unknown; userId: string; code: string }, string];
    expect(logArg.err).toBeDefined();
    expect(logArg.userId).toBe("user-123");
    expect(msg).toBe("alert_create_failed");
  });

  it("DELETE /v2/alerts/:id — calls req.log.error and returns 500 when delete returns an error", async () => {
    mocks.mockFrom.mockReturnValue(
      mocks.makeChain({ error: { message: "delete failed", code: "PGRST100" } }),
    );

    const res = await request(app)
      .delete("/api/v2/alerts/alert-xyz")
      .set("Authorization", "Bearer fake-token");

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: unknown; alertId: string }, string];
    expect(logArg.err).toBeDefined();
    expect(logArg.alertId).toBe("alert-xyz");
    expect(msg).toBe("alert_delete_failed");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// sessions route tests
// ─────────────────────────────────────────────────────────────────────────────

describe("sessions route — error logging", () => {
  let logSpy: Record<string, ReturnType<typeof vi.fn>>;
  let app: ReturnType<typeof express>;

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    logSpy = { error: vi.fn(), warn: vi.fn(), info: vi.fn() };

    const { default: sessionsRouter } = await import("../routes/sessions.js");
    app = makeApp(logSpy);
    app.use("/api", sessionsRouter);
  });

  it("GET /sessions — calls req.log.error and returns 500 when getUserSessions throws", async () => {
    mocks.mockGetUserSessions.mockRejectedValue(new Error("Redis unavailable"));

    const res = await request(app)
      .get("/api/sessions")
      .set("Authorization", "Bearer fake-token");

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: Error; userId: string }, string];
    expect(logArg.err).toBeInstanceOf(Error);
    expect(logArg.userId).toBe("user-123");
    expect(msg).toBe("sessions_fetch_failed");
  });

  it("DELETE /sessions/:sessionId — calls req.log.error and returns 500 when getUserSessions throws", async () => {
    mocks.mockGetUserSessions.mockRejectedValue(new Error("store error"));

    const res = await request(app)
      .delete("/api/sessions/session-abc")
      .set("Authorization", "Bearer fake-token");

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: Error; sessionId: string }, string];
    expect(logArg.err).toBeInstanceOf(Error);
    expect(logArg.sessionId).toBe("session-abc");
    expect(msg).toBe("session_delete_failed");
  });

  it("DELETE /sessions — calls req.log.error and returns 500 when deleteAllOtherSessions throws", async () => {
    mocks.mockDeleteAllOtherSessions.mockRejectedValue(new Error("write failed"));

    const res = await request(app)
      .delete("/api/sessions")
      .set("Authorization", "Bearer fake-token");

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: Error; userId: string }, string];
    expect(logArg.err).toBeInstanceOf(Error);
    expect(logArg.userId).toBe("user-123");
    expect(msg).toBe("sessions_delete_all_failed");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// wallet route tests
// ─────────────────────────────────────────────────────────────────────────────

describe("wallet route — error logging", () => {
  let logSpy: Record<string, ReturnType<typeof vi.fn>>;
  let app: ReturnType<typeof express>;
  let originalAdminToken: string | undefined;

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    logSpy = { error: vi.fn(), warn: vi.fn(), info: vi.fn() };

    originalAdminToken = process.env.ADMIN_TOKEN;
    process.env.ADMIN_TOKEN = TEST_ADMIN_TOKEN;

    const { default: walletRouter } = await import("../routes/wallet.js");
    app = makeApp(logSpy);
    app.use("/api", walletRouter);
  });

  afterEach(() => {
    process.env.ADMIN_TOKEN = originalAdminToken;
  });

  it("POST /wallet/event (admin path) — calls req.log.error and returns 500 when emitNotification throws", async () => {
    mocks.mockEmitNotification.mockRejectedValue(new Error("notification service down"));

    const res = await request(app)
      .post("/api/wallet/event")
      .set("x-admin-token", TEST_ADMIN_TOKEN)
      .send({ targetUserId: "user-abc", title: "موجز المحفظة", body: "تم إضافة مبلغ" });

    expect(res.status).toBe(500);
    expect(logSpy.error).toHaveBeenCalledOnce();
    const [logArg, msg] = logSpy.error.mock.calls[0] as [{ err: Error; recipientId: string }, string];
    expect(logArg.err).toBeInstanceOf(Error);
    expect(logArg.recipientId).toBe("user-abc");
    expect(msg).toBe("wallet_event_emit_failed");
  });
});
