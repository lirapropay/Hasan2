/**
 * adminToken.ts
 *
 * Single source of truth for the ADMIN_TOKEN secret.
 * Calling getAdminToken() when ADMIN_TOKEN is not set terminates the process
 * immediately so a missing env var can never silently fall back to a known value.
 */

let _cached: string | undefined;

export function getAdminToken(): string {
  if (_cached !== undefined) return _cached;

  const token = process.env.ADMIN_TOKEN;
  if (!token) {
    // Use process.stderr so the message is visible even if logger is not yet initialised.
    process.stderr.write(
      "[FATAL] ADMIN_TOKEN environment variable is not set. " +
        "Set it before starting the API server. Exiting.\n",
    );
    process.exit(1);
  }

  _cached = token;
  return _cached;
}
