import { z } from "zod";
import type {
  AppSettings,
  AppState,
  GameStats,
  ItemProgress,
  SessionLog,
} from "@/types/progress";
import { addDays, isValidIsoDate, today } from "./dates";

export const STORAGE_KEY = "toeic14:v1";

const IsoDateSchema = z.string().refine(isValidIsoDate, "Ngày không hợp lệ");

const ItemProgressSchema = z.object({
  id: z.string().min(1),
  step: z.number().int().min(0),
  due: IsoDateSchema,
  learnedOn: IsoDateSchema,
  lapses: z.number().int().min(0),
  weak: z.boolean(),
  mastered: z.boolean(),
  unlocked: z.number().int().min(1).optional(),
});

const SettingsSchema = z.object({
  quickAssessEnabled: z.boolean(),
  speechVoice: z.string(),
  speechRate: z.number().min(0.5).max(1.8),
  theme: z.enum(["system", "light", "dark"]),
  testModeEnabled: z.boolean(),
  mockToday: IsoDateSchema.nullable(),
});

const SessionLogSchema = z.object({
  date: IsoDateSchema,
  type: z.enum(["learn", "review", "game", "story", "test"]),
  day: z.number().int().min(1).max(14).optional(),
  correct: z.number().int().min(0),
  total: z.number().int().min(0),
  durationSec: z.number().min(0).optional(),
});

const GameBucketSchema = z.object({
  played: z.number().int().min(0),
  correct: z.number().int().min(0),
  total: z.number().int().min(0),
});

const GameStatsSchema = z.object({
  roundsPlayed: z.number().int().min(0),
  totalCorrect: z.number().int().min(0),
  totalQuestions: z.number().int().min(0),
  byGame: z.object({
    match: GameBucketSchema,
    "odd-one-out": GameBucketSchema,
    cloze: GameBucketSchema,
  }),
  itemHistory: z.record(
    z.string(),
    z.object({
      recent: z.array(z.boolean()).max(10),
    })
  ),
});

const StreakSchema = z.object({
  current: z.number().int().min(0),
  longest: z.number().int().min(0),
  lastActiveDate: IsoDateSchema.nullable(),
});

export const AppStateSchema = z.object({
  schemaVersion: z.literal(1),
  startDate: IsoDateSchema,
  settings: SettingsSchema,
  items: z.record(z.string(), ItemProgressSchema),
  batchesCompleted: z.array(z.number().int().min(1).max(14)),
  storiesCompleted: z.array(z.number().int().min(1).max(14)).default([]),
  sessions: z.array(SessionLogSchema),
  gameStats: GameStatsSchema,
  streak: StreakSchema,
});

export function createDefaultSettings(): AppSettings {
  return {
    quickAssessEnabled: true,
    speechVoice: "",
    speechRate: 1.0,
    theme: "system",
    testModeEnabled: false,
    mockToday: null,
  };
}

export function createDefaultGameStats(): GameStats {
  return {
    roundsPlayed: 0,
    totalCorrect: 0,
    totalQuestions: 0,
    byGame: {
      match: { played: 0, correct: 0, total: 0 },
      "odd-one-out": { played: 0, correct: 0, total: 0 },
      cloze: { played: 0, correct: 0, total: 0 },
    },
    itemHistory: {},
  };
}

export function createInitialState(startDate: string = today()): AppState {
  return {
    schemaVersion: 1,
    startDate,
    settings: createDefaultSettings(),
    items: {},
    batchesCompleted: [],
    storiesCompleted: [],
    sessions: [],
    gameStats: createDefaultGameStats(),
    streak: {
      current: 0,
      longest: 0,
      lastActiveDate: null,
    },
  };
}

export function migrateState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = { ...(raw as Record<string, unknown>) };
  if (candidate.schemaVersion === undefined) {
    candidate.schemaVersion = 1;
  }
  if (!Array.isArray(candidate.storiesCompleted)) {
    candidate.storiesCompleted = [];
  }
  const parsed = AppStateSchema.safeParse(candidate);
  if (!parsed.success) return null;
  return parsed.data;
}

export function updateStreak(state: AppState, activeDate: string): AppState {
  const { lastActiveDate, current, longest } = state.streak;
  if (lastActiveDate === activeDate) {
    return state;
  }
  const yesterday = addDays(activeDate, -1);
  const nextCurrent = lastActiveDate === yesterday ? current + 1 : 1;
  return {
    ...state,
    streak: {
      current: nextCurrent,
      longest: Math.max(longest, nextCurrent),
      lastActiveDate: activeDate,
    },
  };
}

export function appendSession(state: AppState, log: SessionLog): AppState {
  const updated = updateStreak(state, log.date);
  return {
    ...updated,
    sessions: [...updated.sessions.slice(-199), log],
  };
}

export function recordGameOutcome(
  state: AppState,
  gameType: "match" | "odd-one-out" | "cloze",
  results: { itemId: string; correct: boolean }[],
  activeDate: string
): AppState {
  const correct = results.filter((r) => r.correct).length;
  const total = results.length;

  const nextHistory = { ...state.gameStats.itemHistory };
  const nextItems: Record<string, ItemProgress> = { ...state.items };

  for (const res of results) {
    const prev = nextHistory[res.itemId]?.recent ?? [];
    const recent = [...prev, res.correct].slice(-3);
    nextHistory[res.itemId] = { recent };

    // Mark item as weak if accuracy < 60% in last 3 attempts; NEVER change SRS step
    if (recent.length >= 3) {
      const okCount = recent.filter(Boolean).length;
      if (okCount / recent.length < 0.6 && nextItems[res.itemId]) {
        nextItems[res.itemId] = {
          ...nextItems[res.itemId],
          weak: true,
        };
      }
    }
  }

  const prevBucket = state.gameStats.byGame[gameType];
  const nextState: AppState = {
    ...state,
    items: nextItems,
    gameStats: {
      roundsPlayed: state.gameStats.roundsPlayed + 1,
      totalCorrect: state.gameStats.totalCorrect + correct,
      totalQuestions: state.gameStats.totalQuestions + total,
      byGame: {
        ...state.gameStats.byGame,
        [gameType]: {
          played: prevBucket.played + 1,
          correct: prevBucket.correct + correct,
          total: prevBucket.total + total,
        },
      },
      itemHistory: nextHistory,
    },
  };

  return appendSession(nextState, {
    date: activeDate,
    type: "game",
    correct,
    total,
  });
}

export interface BackupParseResult {
  ok: true;
  state: AppState;
  summary: {
    learnedCount: number;
    batchesCompleted: number;
    startDate: string;
    sessionsCount: number;
  };
}

export interface BackupParseError {
  ok: false;
  error: string;
}

export function exportBackupJson(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseBackupJson(
  jsonText: string
): BackupParseResult | BackupParseError {
  try {
    const raw = JSON.parse(jsonText);
    const migrated = migrateState(raw);
    if (!migrated) {
      return {
        ok: false,
        error:
          "Không đọc được tệp. Chọn tệp .json đã xuất từ TOEIC 14.",
      };
    }
    return {
      ok: true,
      state: migrated,
      summary: {
        learnedCount: Object.keys(migrated.items).length,
        batchesCompleted: migrated.batchesCompleted.length,
        startDate: migrated.startDate,
        sessionsCount: migrated.sessions.length,
      },
    };
  } catch {
    return {
      ok: false,
      error: "Không đọc được tệp. Chọn tệp .json đã xuất từ TOEIC 14.",
    };
  }
}

// --- Client Store with useSyncExternalStore & Safe localStorage Fallback ---

export interface StoreSnapshot {
  state: AppState;
  hydrated: boolean;
  storageAvailable: boolean;
}

const SERVER_STATE: AppState = createInitialState("2026-01-01");
const SERVER_SNAPSHOT: StoreSnapshot = {
  state: SERVER_STATE,
  hydrated: false,
  storageAvailable: true,
};

let currentSnapshot: StoreSnapshot = SERVER_SNAPSHOT;
let initialized = false;
let writeTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function testStorageWritable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const probeKey = "__toeic14_probe__";
    window.localStorage.setItem(probeKey, "1");
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

function writeImmediate(state: AppState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    currentSnapshot = {
      ...currentSnapshot,
      storageAvailable: false,
    };
    emitChange();
  }
}

function scheduleWrite(state: AppState) {
  if (!currentSnapshot.storageAvailable) return;
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = null;
    writeImmediate(state);
  }, 150);
}

export function initClientStore(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const available = testStorageWritable();
  let loaded: AppState | null = null;

  if (available) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        loaded = migrateState(JSON.parse(raw));
      }
    } catch {
      loaded = null;
    }
  }

  const initial = loaded ?? createInitialState(today());
  currentSnapshot = {
    state: initial,
    hydrated: true,
    storageAvailable: available,
  };

  if (available && !loaded) {
    writeImmediate(initial);
  }

  window.addEventListener("beforeunload", () => {
    if (writeTimer) {
      clearTimeout(writeTimer);
      writeTimer = null;
      writeImmediate(currentSnapshot.state);
    }
  });

  emitChange();
}

export function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);
  if (!initialized && typeof window !== "undefined") {
    initClientStore();
  }
  return () => {
    listeners.delete(listener);
  };
}

export function getStoreSnapshot(): StoreSnapshot {
  if (!initialized && typeof window !== "undefined") {
    initClientStore();
  }
  return currentSnapshot;
}

export function getServerStoreSnapshot(): StoreSnapshot {
  return SERVER_SNAPSHOT;
}

export function updateStore(updater: (prev: AppState) => AppState): void {
  if (!initialized && typeof window !== "undefined") {
    initClientStore();
  }
  const next = updater(currentSnapshot.state);
  if (next === currentSnapshot.state) return;
  currentSnapshot = {
    ...currentSnapshot,
    state: next,
  };
  scheduleWrite(next);
  emitChange();
}

export function replaceStoreState(next: AppState): void {
  if (writeTimer) {
    clearTimeout(writeTimer);
    writeTimer = null;
  }
  currentSnapshot = {
    ...currentSnapshot,
    state: next,
    hydrated: true,
  };
  if (currentSnapshot.storageAvailable) {
    writeImmediate(next);
  }
  emitChange();
}

export function resetStoreState(): void {
  replaceStoreState(createInitialState(today()));
}

export function getEffectiveToday(state: AppState): string {
  if (state.settings.testModeEnabled && state.settings.mockToday) {
    return today(state.settings.mockToday);
  }
  return today();
}
