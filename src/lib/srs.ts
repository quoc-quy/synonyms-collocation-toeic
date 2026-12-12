import type { ItemProgress, ItemVisualStatus } from "@/types/progress";
import { addDays, compareDates, getFinalDate } from "./dates";

export const GAPS = [1, 2, 4, 8, 16] as const;
export const LARGE_GROUP_THRESHOLD = 7;
export const LARGE_GROUP_CORE = 5;
export const WRONG_REQUEUE_MIN_GAP = 4;

export type QuickAssessChoice = "know" | "vague" | "unknown";

export function clampDueToDeadline(
  dueDate: string,
  currentDate: string,
  startDate: string
): string {
  const finalDate = getFinalDate(startDate);
  if (
    compareDates(currentDate, finalDate) <= 0 &&
    compareDates(dueDate, finalDate) > 0
  ) {
    return finalDate;
  }
  return dueDate;
}

export function createLearnedItem(
  id: string,
  learnedOn: string,
  startDate: string,
  choice: QuickAssessChoice = "unknown",
  totalTerms = 1
): ItemProgress {
  const isLarge = totalTerms >= LARGE_GROUP_THRESHOLD;
  if (choice === "know") {
    const due = clampDueToDeadline(addDays(learnedOn, 3), learnedOn, startDate);
    return {
      id,
      step: 1,
      due,
      learnedOn,
      lapses: 0,
      weak: false,
      mastered: false,
      ...(isLarge ? { unlocked: totalTerms } : {}),
    };
  }

  const due = clampDueToDeadline(addDays(learnedOn, GAPS[0]), learnedOn, startDate);
  return {
    id,
    step: 0,
    due,
    learnedOn,
    lapses: 0,
    weak: false,
    mastered: false,
    ...(isLarge ? { unlocked: LARGE_GROUP_CORE } : {}),
  };
}

export interface ReviewOutcome {
  item: ItemProgress;
  newlyUnlocked: boolean;
}

export function reviewItem(
  item: ItemProgress,
  correct: boolean,
  reviewDate: string,
  startDate: string,
  totalTerms = 1
): ReviewOutcome {
  if (correct) {
    const nextStep = item.step + 1;
    const gapIndex = Math.min(nextStep, GAPS.length - 1);
    const rawDue = addDays(reviewDate, GAPS[gapIndex]);
    const due = clampDueToDeadline(rawDue, reviewDate, startDate);

    const isLarge = totalTerms >= LARGE_GROUP_THRESHOLD;
    const prevUnlocked = item.unlocked ?? (isLarge ? LARGE_GROUP_CORE : totalTerms);
    const newlyUnlocked = isLarge && prevUnlocked < totalTerms;

    return {
      item: {
        ...item,
        step: nextStep,
        due,
        weak: nextStep >= 2 ? false : item.weak,
        ...(isLarge ? { unlocked: totalTerms } : {}),
      },
      newlyUnlocked,
    };
  }

  const due = clampDueToDeadline(addDays(reviewDate, 1), reviewDate, startDate);
  const nextLapses = item.lapses + 1;
  return {
    item: {
      ...item,
      step: 0,
      due,
      lapses: nextLapses,
      weak: item.weak || nextLapses >= 2,
      mastered: false,
    },
    newlyUnlocked: false,
  };
}

export function applyFinalExamResult(
  item: ItemProgress,
  correct: boolean,
  examDate: string,
  totalTerms = 1
): ItemProgress {
  const isLarge = totalTerms >= LARGE_GROUP_THRESHOLD;
  if (correct) {
    const nextStep = Math.max(item.step, 3);
    const gapIndex = Math.min(nextStep, GAPS.length - 1);
    return {
      ...item,
      step: nextStep,
      due: addDays(examDate, GAPS[gapIndex]),
      weak: false,
      mastered: true,
      ...(isLarge ? { unlocked: totalTerms } : {}),
    };
  }

  return {
    ...item,
    step: 1,
    due: addDays(examDate, 1),
    lapses: item.lapses + 1,
    weak: true,
    mastered: false,
  };
}

export function isItemDue(item: ItemProgress, currentDate: string): boolean {
  return compareDates(item.due, currentDate) <= 0;
}

export function getDueItems(
  items: Record<string, ItemProgress>,
  currentDate: string
): ItemProgress[] {
  return Object.values(items)
    .filter((item) => isItemDue(item, currentDate))
    .sort((a, b) => {
      // Weak & older due dates first
      if (a.weak !== b.weak) return a.weak ? -1 : 1;
      const dc = compareDates(a.due, b.due);
      if (dc !== 0) return dc;
      return a.step - b.step;
    });
}

export interface ReviewQueueEntry {
  itemId: string;
  isRetry: boolean;
}

export function buildReviewQueue(dueItems: ItemProgress[]): ReviewQueueEntry[] {
  return dueItems.map((item) => ({ itemId: item.id, isRetry: false }));
}

export function requeueWrongCard(
  queue: ReviewQueueEntry[],
  currentIndex: number,
  itemId: string,
  minGap: number = WRONG_REQUEUE_MIN_GAP
): ReviewQueueEntry[] {
  const next = [...queue];
  const insertAt = Math.min(next.length, currentIndex + 1 + minGap);
  next.splice(insertAt, 0, { itemId, isRetry: true });
  return next;
}

export function getVisualStatus(item?: ItemProgress): ItemVisualStatus {
  if (!item) return "unseen";
  if (item.mastered) return "mastered";
  if (item.step >= 2) return "solid";
  if (item.step === 1) return "remembering";
  return "learning";
}

export function forecastDueCounts(
  items: Record<string, ItemProgress>,
  fromDate: string,
  days = 7
): { date: string; count: number }[] {
  const result: { date: string; count: number }[] = [];
  const all = Object.values(items);
  for (let offset = 0; offset < days; offset++) {
    const target = addDays(fromDate, offset);
    const count =
      offset === 0
        ? all.filter((it) => compareDates(it.due, target) <= 0).length
        : all.filter((it) => it.due === target).length;
    result.push({ date: target, count });
  }
  return result;
}
