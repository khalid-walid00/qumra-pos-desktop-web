import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { syncNow, retryDeadMutation, discardDeadMutation } from "@qumra/shared/lib/db/sync-engine";
import { notifyDataChanged } from "@qumra/shared/lib/broadcast";
import {
  getPendingCount,
  getDeadCount,
  getRetryingCount,
  getDeadMutations,
} from "@qumra/shared/lib/db/mutation-queue";
import {
  syncOrdersFromServer,
  storeAllProducts,
  storeAllCollections,
  storeAllCustomers,
  storeAllShifts,
  storeAllStores,
  storeAllLocations,
  storeAllCountries,
} from "@qumra/shared/lib/db/cache-utils";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import { useNetworkStatus } from "./useNetworkStatus";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import type { DbMutation } from "@qumra/shared/lib/db/types";

const LAST_SYNC_KEY = "lastSyncAt";

async function readLastSync(): Promise<string | null> {
  try {
    const row = await db.meta.get(LAST_SYNC_KEY);
    return row?.value ?? null;
  } catch {
    return null;
  }
}

async function writeLastSync(iso: string): Promise<void> {
  try {
    await db.meta.put({ key: LAST_SYNC_KEY, value: iso });
  } catch {
    /* ignore */
  }
}

interface SyncState {
  status: "idle" | "syncing" | "error";
  lastSyncedAt: string | null;
  error: string | null;
  pendingCount: number;
  retryingCount: number;
  deadCount: number;
  deadMutations: DbMutation[];
}

export function useSync() {
  const queryClient = useQueryClient();
  const isOnline = useNetworkStatus();
  const wasOffline = useRef(true);
  const [state, setState] = useState<SyncState>({
    status: "idle",
    lastSyncedAt: null,
    error: null,
    pendingCount: 0,
    retryingCount: 0,
    deadCount: 0,
    deadMutations: [],
  });

  const refreshCounts = useCallback(async () => {
    try {
      const [pendingCount, retryingCount, deadCount, deadMutations, lastSyncedAt] =
        await Promise.all([
          getPendingCount(),
          getRetryingCount(),
          getDeadCount(),
          getDeadMutations(),
          readLastSync(),
        ]);
      setState((s) => ({
        ...s,
        pendingCount,
        retryingCount,
        deadCount,
        deadMutations,
        lastSyncedAt: lastSyncedAt ?? s.lastSyncedAt,
      }));
    } catch {
      /* ignore */
    }
  }, []);

  const isTriggering = useRef(false);

  const triggerRefetch = useCallback(async () => {
    try {
      const isOwner = useAuth.getState().operator?.isOwner ?? false;
      await Promise.allSettled([
        syncOrdersFromServer(),
        storeAllProducts(),
        storeAllCollections(),
        storeAllCustomers(),
        storeAllShifts(),
        storeAllCountries(),
        ...(isOwner ? [storeAllStores(), storeAllLocations()] : []),
      ]);
      notifyDataChanged();
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders, "dailyStats"] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.products] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.collections] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.customers] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.currentShift] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.countries] });
      if (isOwner) {
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.locations] });
      }
      const iso = new Date().toISOString();
      await writeLastSync(iso);
      await refreshCounts();
    } catch {
      /* refetch errors are non-fatal */
    }
  }, [queryClient, refreshCounts]);

  const triggerSync = useCallback(async () => {
    if (isTriggering.current) return;
    isTriggering.current = true;
    setState((s) => ({ ...s, status: "syncing", error: null }));
    try {
      await syncNow();
      /* Refetch + query invalidation moved to qumra:sync-completed handler
         so it always runs AFTER sync completes, even when another sync
         cycle was already in progress (race with setupSyncListeners). */
    } catch (err) {
      setState((s) => ({
        ...s,
        status: "error",
        error: err instanceof Error ? err.message : "Sync failed",
      }));
    } finally {
      setState((s) => ({ ...s, status: "idle" }));
      isTriggering.current = false;
    }
  }, []);

  useEffect(() => {
    refreshCounts();
    const interval = setInterval(refreshCounts, 10_000);
    const onMutation = () => {
      refreshCounts();
    };
    const onSync = async () => {
      await triggerRefetch();
      refreshCounts();
    };
    const onLocationChanged = () => {
      if (isOnline) triggerSync();
    };
    window.addEventListener("qumra:mutation-enqueued", onMutation);
    window.addEventListener("qumra:sync-completed", onSync);
    window.addEventListener("qumra:location-changed", onLocationChanged);
    return () => {
      clearInterval(interval);
      window.removeEventListener("qumra:mutation-enqueued", onMutation);
      window.removeEventListener("qumra:sync-completed", onSync);
      window.removeEventListener("qumra:location-changed", onLocationChanged);
    };
  }, [refreshCounts, isOnline, triggerSync, triggerRefetch]);

  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      wasOffline.current = !isOnline;
      if (isOnline) {
        triggerSync();
      }
      return;
    }
    if (isOnline && wasOffline.current) {
      triggerSync();
    }
    wasOffline.current = !isOnline;
  }, [isOnline, triggerSync]);

  return {
    ...state,
    isOnline,
    triggerSync,
    retryDeadMutation,
    discardDeadMutation,
  };
}
