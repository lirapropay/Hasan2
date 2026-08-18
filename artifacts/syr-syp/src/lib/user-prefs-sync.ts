/**
 * user-prefs-sync.ts
 *
 * Syncs user preferences (notification read/dismissed state, vendor ratings)
 * between localStorage (immediate local state) and the server (cross-device
 * persistence).  The module-level token getter follows the same pattern as
 * customFetch's setAuthTokenGetter — it is set synchronously during render in
 * AuthSetup so the getter is always available before any async call fires.
 */

type TokenGetter = () => Promise<string | null>;

let _tokenGetter: TokenGetter | null = null;

export function setPrefsTokenGetter(getter: TokenGetter | null): void {
  _tokenGetter = getter;
}

async function apiCall(path: string, method: string, body?: unknown): Promise<unknown> {
  if (!_tokenGetter) return null;
  try {
    const token = await _tokenGetter();
    if (!token) return null;
    const res = await fetch(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

/**
 * Fetch user prefs from server and MERGE into localStorage.
 * Called once when the user signs in — ensures cross-device state is restored.
 */
export async function loadPrefsFromServer(): Promise<void> {
  const data = (await apiCall("/api/user/prefs", "GET")) as {
    notificationReadIds: number[];
    notificationDismissedIds: number[];
    vendorRatings: Record<string, string>;
  } | null;

  if (!data) return;

  if (data.notificationReadIds?.length) {
    try {
      const existing: number[] = JSON.parse(
        localStorage.getItem("syp-notifications-read") ?? "[]"
      );
      const merged = [...new Set([...existing, ...data.notificationReadIds])];
      localStorage.setItem("syp-notifications-read", JSON.stringify(merged));
    } catch { /* ignore */ }
  }

  if (data.notificationDismissedIds?.length) {
    try {
      const existing: number[] = JSON.parse(
        localStorage.getItem("syp-notifications-dismissed-v1") ?? "[]"
      );
      const merged = [...new Set([...existing, ...data.notificationDismissedIds])];
      localStorage.setItem("syp-notifications-dismissed-v1", JSON.stringify(merged));
    } catch { /* ignore */ }
  }

  if (data.vendorRatings && Object.keys(data.vendorRatings).length > 0) {
    try {
      const existing: Record<string, string> = JSON.parse(
        localStorage.getItem("syp-vendor-ratings") ?? "{}"
      );
      const merged = { ...existing, ...data.vendorRatings };
      localStorage.setItem("syp-vendor-ratings", JSON.stringify(merged));
    } catch { /* ignore */ }
  }
}

/** Fire-and-forget: persist newly-read notification IDs to server */
export function syncReadIds(ids: number[]): void {
  if (!ids.length) return;
  void apiCall("/api/user/prefs", "PATCH", { addReadIds: ids });
}

/** Fire-and-forget: persist newly-dismissed notification IDs to server */
export function syncDismissedIds(ids: number[]): void {
  if (!ids.length) return;
  void apiCall("/api/user/prefs", "PATCH", { addDismissedIds: ids });
}

/** Fire-and-forget: persist a vendor rating (or removal) to server */
export function syncVendorRating(
  businessName: string,
  vote: "up" | "down" | null
): void {
  void apiCall("/api/user/prefs", "PATCH", { vendorRating: { businessName, vote } });
}
