"use client";

import { useSyncExternalStore } from "react";
import {
  getEffectiveToday,
  getServerStoreSnapshot,
  getStoreSnapshot,
  subscribeStore,
  type StoreSnapshot,
} from "@/lib/storage";

export function useAppState(): StoreSnapshot & { todayIso: string } {
  const snapshot = useSyncExternalStore(
    subscribeStore,
    getStoreSnapshot,
    getServerStoreSnapshot
  );
  const todayIso = snapshot.hydrated
    ? getEffectiveToday(snapshot.state)
    : snapshot.state.startDate;
  return { ...snapshot, todayIso };
}
