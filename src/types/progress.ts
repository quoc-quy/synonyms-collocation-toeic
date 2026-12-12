export type ThemeMode = "system" | "light" | "dark";

export interface ItemProgress {
  id: string;
  step: number;
  due: string; // YYYY-MM-DD
  learnedOn: string; // YYYY-MM-DD
  lapses: number;
  weak: boolean;
  mastered: boolean;
  unlocked?: number;
}

export interface AppSettings {
  quickAssessEnabled: boolean;
  speechVoice: string;
  speechRate: number;
  theme: ThemeMode;
  testModeEnabled: boolean;
  mockToday: string | null; // YYYY-MM-DD or null
}

export interface SessionLog {
  date: string; // YYYY-MM-DD
  type: "learn" | "review" | "game" | "story" | "test";
  day?: number;
  correct: number;
  total: number;
  durationSec?: number;
}

export interface GameItemHistory {
  recent: boolean[]; // up to last 3 attempts
}

export interface GameStats {
  roundsPlayed: number;
  totalCorrect: number;
  totalQuestions: number;
  byGame: {
    match: { played: number; correct: number; total: number };
    "odd-one-out": { played: number; correct: number; total: number };
    cloze: { played: number; correct: number; total: number };
  };
  itemHistory: Record<string, GameItemHistory>;
}

export interface StreakInfo {
  current: number;
  longest: number;
  lastActiveDate: string | null; // YYYY-MM-DD
}

export interface AppState {
  schemaVersion: 1;
  startDate: string; // YYYY-MM-DD
  settings: AppSettings;
  items: Record<string, ItemProgress>;
  batchesCompleted: number[]; // days 1..14 completed
  storiesCompleted: number[]; // days 1..14 stories completed
  sessions: SessionLog[];
  gameStats: GameStats;
  streak: StreakInfo;
}

export type ItemVisualStatus =
  | "unseen"
  | "learning"
  | "remembering"
  | "solid"
  | "mastered";
