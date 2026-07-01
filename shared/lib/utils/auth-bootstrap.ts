import { useAuth } from "@qumra/shared/lib/stores/auth";
import type { AuthUser } from "@qumra/shared/lib/stores/auth";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { exchangeCode } from "@qumra/shared/lib/apis/handoff.api";
import { getPendingCount } from "@qumra/shared/lib/db/mutation-queue";

interface BootstrapResult {
  token: string | null;
  error?: string;
}

/** Reads `code` or legacy `token` from URL, exchanges if needed, and returns the result. */
export async function bootstrapAuthFromUrl(): Promise<BootstrapResult> {
  if (typeof window === "undefined") return { token: null };

  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");

  /* ── New flow: opaque code exchanged for Token B ── */
  if (code) {
    try {
      const res = await exchangeCode(code);
      if (!res.success || !res.data) {
        return { token: null, error: res.message ?? "Invalid or expired session link" };
      }
      const cs = useAuth.getState();
      if (cs.token && cs.token !== res.data.token) cs.clearPosSession();
      await cs.setAuth({
        token: res.data.token,
        app: res.data.storeId,
        ...(res.data.locationId ? { locationId: res.data.locationId } : {}),
      });
      const codeState = useAuth.getState();
      if (codeState.token && codeState.app) {
        await db.auth.put({
          id: 1,
          token: codeState.token,
          app: codeState.app,
          locationId: codeState.locationId,
          user: codeState.user,
          posToken: codeState.posToken,
          operator: codeState.operator,
        });
      }
      cleanParams(params, ["code", "subdomain"]);
      return { token: res.data.token };
    } catch {
      return { token: null, error: "Network error. Please try again." };
    }
  }

  /* ── Legacy flow: direct token in URL ── */
  const token = params.get("token");
  if (!token) return { token: null };

  const app = params.get("app") ?? undefined;
  const locationId = params.get("location");
  const userId = params.get("user_id") ?? undefined;
  const userName = params.get("user_name")
    ? decodeURIComponent(params.get("user_name")!)
    : undefined;
  const userRole = params.get("user_role") ?? undefined;
  const userEmail = params.get("user_email") ?? undefined;

  const user: AuthUser | undefined =
    userId || userName
      ? {
          id: userId ?? "unknown",
          name: userName ?? "الكاشير",
          role: userRole,
          email: userEmail,
        }
      : undefined;

  if (token && !app && !locationId) {
    const saved = await db.auth.get(1);
    if (saved && saved.token === token) {
      /* Same token — force re-auth through store/location/PIN screens.
         This allows the user to pick a different store or location (a user can have
         many stores/locations, each PIN code is scoped to a single user).
         We use setState() directly (not setAuth()) to keep unsynced data & mutations
         intact — clearUserData() would destroy cached reference data we don't want
         to refetch for non-owners. */
      const pendingCount = await getPendingCount().catch(() => 0);
      if (pendingCount > 0) {
        try {
          const { syncNow } = await import("@qumra/shared/lib/db/sync-engine");
          await syncNow();
        } catch {
          /* best-effort — proceed even if sync fails */
        }
      }
      useAuth.setState({
        token,
        app: null,
        locationId: null,
        posToken: null,
        operator: null,
        ...(saved.user ? { user: saved.user } : {}),
      });
    } else {
      await useAuth
        .getState()
        .setAuth({ token, app: null, locationId: null, posToken: null, operator: null });
    }
  } else {
    const cs = useAuth.getState();
    if (cs.token && cs.token !== token) cs.clearPosSession();
    await cs.setAuth({
      token,
      ...(app ? { app } : {}),
      ...(locationId ? { locationId } : {}),
      ...(user ? { user } : {}),
    });
  }

  /* Ensure auth survives a page refresh before we strip URL params.
     For the same-token flow (above) app is null so the user must re-select
     store/location/PIN on the next load. */
  const legacyState = useAuth.getState();
  if (legacyState.token) {
    await db.auth.put({
      id: 1,
      token: legacyState.token,
      app: legacyState.app,
      locationId: legacyState.locationId,
      user: legacyState.user,
      posToken: legacyState.posToken,
      operator: legacyState.operator,
    });
  }

  cleanParams(params, [
    "token",
    "app",
    "location",
    "user_id",
    "user_name",
    "user_role",
    "user_email",
  ]);
  return { token };
}

function cleanParams(params: URLSearchParams, keys: string[]) {
  const cleaned = new URLSearchParams(params);
  for (const k of keys) cleaned.delete(k);
  const qs = cleaned.toString();
  const newUrl = window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash;
  window.history.replaceState({}, "", newUrl);
}
