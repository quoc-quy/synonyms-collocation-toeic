export type Pos =
  | "n"
  | "v"
  | "adj"
  | "adv"
  | "prep"
  | "conj"
  | "adj/adv"
  | "v/adj";

export interface Term {
  text: string;
  variants?: string[];
  note?: string;
  subLabel?: string;
}

export interface Group {
  id: string;
  no: number;
  raw: string;
  pos: Pos;
  vi: string;
  terms: Term[];
  coreCount: number;
  day: number;
  relatedCollocationIds: string[];
  note?: string;
}

export interface Collocation {
  id: string;
  no: number;
  phrase: string;
  vi: string;
  day: number;
  relatedGroupIds: string[];
}

export interface ExampleEntry {
  en: string;
  surface: string;
  vi?: string;
}

export type ExampleMap = Record<string, ExampleEntry>;

export interface CollocationContentEntry {
  sentence: string;
  sentenceVi?: string;
  answer: string;
  distractors: [string, string, string];
}

export type CollocationContent = Record<string, CollocationContentEntry>;

export interface GrammarNote {
  title: string;
  pattern: string;
  examples: string[];
  examplesVi?: string[];
  nuance?: string;
}

export type GrammarNotesMap = Record<string, GrammarNote>;

export interface StoryQuestion {
  type: "vocab" | "comprehension";
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanationVi: string;
}

export interface Story {
  day: number;
  title: string;
  body: string;
  summaryVi: string;
  questions: StoryQuestion[];
}

export interface GeneratedDeck {
  meta: {
    generatedAt: string;
    groupCount: number;
    collocationCount: number;
    totalItems: number;
    aiUnreviewed: boolean;
  };
  groups: Group[];
  collocations: Collocation[];
  examples: ExampleMap;
  collocationContent: CollocationContent;
  grammarNotes: GrammarNotesMap;
}

export interface DayPlan {
  day: number;
  kind: "new" | "consolidate" | "exam";
  groupIds: string[];
  collocationIds: string[];
  itemIds: string[];
}

export interface GeneratedSchedule {
  totalDays: number;
  days: DayPlan[];
  usedDefaultSplit: boolean;
}
