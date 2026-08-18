import { requireSupabaseAdmin } from "../lib/supabase-admin.js";
import { randomUUID } from "node:crypto";

interface QrLoginRecord {
  userId: string;
  email: string;
  hashedToken: string;
  originatorAccessToken: string;
  expiresAt: number;
  used: boolean;
}

const QR_TTL_MS = 3 * 60 * 1000; // 3 minutes

const store = new Map<string, QrLoginRecord>();

function cleanupExpired(): void {
  const now = Date.now();
  for (const [token, rec] of store) {
    if (rec.expiresAt < now) store.delete(token);
  }
}

export async function generateQrLogin(
  userId: string,
  email: string,
  originatorAccessToken: string,
): Promise<{ token: string; expiresAt: number }> {
  cleanupExpired();
  const admin = requireSupabaseAdmin();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (error || !data?.properties?.hashed_token) {
    throw Object.assign(new Error(error?.message ?? "Failed to generate QR login link"), { statusCode: 500 });
  }

  const token = randomUUID();
  const expiresAt = Date.now() + QR_TTL_MS;
  store.set(token, {
    userId,
    email,
    hashedToken: data.properties.hashed_token,
    originatorAccessToken,
    expiresAt,
    used: false,
  });
  return { token, expiresAt };
}

export async function redeemQrLogin(
  token: string,
): Promise<{ access_token: string; refresh_token: string; expires_at: number; userId: string; email: string }> {
  const rec = store.get(token);
  if (!rec) throw Object.assign(new Error("رمز غير صالح أو منتهي"), { statusCode: 404 });
  if (rec.used) throw Object.assign(new Error("تم استخدام هذا الرمز مسبقاً"), { statusCode: 409 });
  if (rec.expiresAt < Date.now()) {
    store.delete(token);
    throw Object.assign(new Error("انتهت صلاحية الرمز"), { statusCode: 410 });
  }

  rec.used = true;
  const admin = requireSupabaseAdmin();
  const { data, error } = await admin.auth.verifyOtp({
    token_hash: rec.hashedToken,
    type: "magiclink",
  });
  if (error || !data?.session) {
    store.delete(token);
    throw Object.assign(new Error(error?.message ?? "فشل تسجيل الدخول"), { statusCode: 500 });
  }

  // Best-effort: sign out the originating device that displayed the QR code.
  try {
    await admin.auth.admin.signOut(rec.originatorAccessToken, "global");
  } catch {
    // Non-critical — proceed even if originator sign-out fails
  }

  store.delete(token);

  return {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
    userId: rec.userId,
    email: rec.email,
  };
}
