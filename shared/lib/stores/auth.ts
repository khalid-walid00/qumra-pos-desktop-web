import { create } from "zustand";
import { db, clearUserData, clearLocationData } from "@qumra/shared/lib/db/qumra.db";
import { syncNow } from "@qumra/shared/lib/db/sync-engine";
import { getPendingCount } from "@qumra/shared/lib/db/mutation-queue";
import { debounce } from "@qumra/shared/lib/utils/debounce";

export interface AuthUser {
  id: string;
  name: string;
  role?: string;
  email?: string;
}

export interface PosOperator {
  id: string;
  firstName: string;
  lastName: string;
  isOwner: boolean;
  role: { id: string; title: string; key: string | null };
  scopes: string[];
}

interface AuthState {
  token: string | null;
  app: string | null;
  locationId: string | null;
  user: AuthUser | null;
  posToken: string | null;
  operator: PosOperator | null;

  setAuth: (
    data: Partial<
      Omit<
        AuthState,
        "setAuth" | "setLocation" | "signOut" | "setPosSession" | "clearPosSession"
      >
    >,
  ) => void;
  setLocation: (locationId: string | null) => void;
  setPosSession: (posToken: string, operator: PosOperator) => void;
  clearPosSession: () => void;
  signOut: () => void;
}

const isValidObjectId = (v: unknown): v is string =>
  typeof v === "string" && /^[a-fA-F0-9]{24}$/.test(v);

let _signingOut = false;

export const useAuth = create<AuthState>()((set, get) => ({
  token: null,
  app: null,
  locationId: null,
  user: null,
  posToken: null,
  operator: null,

  setAuth: async (data) => {
    const prev = get();
    const tokenChanged = "token" in data && data.token !== prev.token;
    const appChanged = "app" in data && data.app !== prev.app;
    if (tokenChanged || appChanged) {
      const pendingCount = await getPendingCount().catch(() => 0);
      if (pendingCount > 0) {
        try {
          await syncNow();
        } catch {
          /* best-effort — proceed even if sync fails */
        }
      }
      const keepStoreData = !prev.operator?.isOwner;
      await clearUserData(prev.app ?? undefined, keepStoreData).catch(() => {});
      /* DbLocation / DbStore have no app field — when switching stores,
         always clear them so the next useLocations/useStores fetch fresh data. */
      if (appChanged) {
        await db.locations.clear().catch(() => {});
      }
    }
    set((s) => ({ ...s, ...data }));
  },
  setLocation: async (locationId) => {
    const prev = get();
    if (locationId !== prev.locationId) {
      /* Capture old location BEFORE updating zustand — clearLocationData
         needs the DEPARTING location's scope, not the new one */
      const prevLocationId = prev.locationId;
      const pendingCount = await getPendingCount().catch(() => 0);
      if (pendingCount > 0) {
        try {
          await syncNow();
        } catch {
          /* best-effort — proceed even if sync fails */
        }
      }
      set({ locationId });
      await clearLocationData(prevLocationId).catch(() => {});
      window.dispatchEvent(new CustomEvent("qumra:location-changed"));
    } else {
      set({ locationId });
    }
  },
  setPosSession: (posToken, operator) => {
    set({ posToken, operator });
  },
  clearPosSession: () => {
    set({ posToken: null, operator: null });
  },
  signOut: async () => {
    if (_signingOut) return;
    _signingOut = true;
    const prevOperator = get().operator;
    try {
      await syncNow();
    } catch {
      /* best-effort */
    }
    set({
      token: null,
      app: null,
      locationId: null,
      user: null,
      posToken: null,
      operator: null,
    });
    /* Non-owners lack fetch permissions — preserve stores/locations
       loaded once before PIN unlock so subsequent logins don't require API calls. */
    const keepStoreData = !prevOperator?.isOwner;
    await clearUserData(undefined, keepStoreData).catch(() => {});
    _signingOut = false;
  },
}));

export const isAuthenticated = () => {
  const s = useAuth.getState();
  return !!s.token && !!s.app;
};

/** Snapshot of current auth scope for tagging Dexie writes.
 *  Returns undefined-safe { app, locationId } so callers can spread it. */
export function getScope(): { app?: string; locationId?: string } {
  const s = useAuth.getState();
  return { app: s.app ?? undefined, locationId: s.locationId ?? undefined };
}

/* ─── Dexie persistence ─── */

const persistAuthToDexie = debounce(async (s: AuthState) => {
  const isValid = s.token && s.app && (!s.locationId || isValidObjectId(s.locationId));
  if (!isValid) return;
  await db.auth.put({
    id: 1,
    token: s.token,
    app: s.app,
    locationId: s.locationId,
    user: s.user,
    posToken: s.posToken,
    operator: s.operator,
  });
}, 300);

useAuth.subscribe((s) => {
  persistAuthToDexie(s);
});

/* ─── Hydration on init (only if no token already set via URL params) ─── */

export const authHydration = db.auth.get(1).then((saved) => {
  const current = useAuth.getState();
  if (current.token) return;
  if (!saved || !saved.token) return;
  useAuth.setState({
    token: saved.token,
    app: saved.app,
    locationId: saved.locationId,
    user: saved.user,
    posToken: saved.posToken ?? null,
    operator: saved.operator ?? null,
  });
});
