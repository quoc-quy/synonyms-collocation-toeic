import type { DayPlan, GeneratedSchedule } from "@/types/deck";

export interface ScheduleInputItem {
  id: string;
  no: number;
}

export interface ScheduleConfig {
  totalDays: number;
  newItemDays: number;
  groupSplit: number[];
  collocationSplit: number[];
}

export const DEFAULT_SCHEDULE_CONFIG: ScheduleConfig = {
  totalDays: 14,
  newItemDays: 10,
  groupSplit: [17, 17, 17, 17, 17, 17, 17, 17, 17, 18],
  collocationSplit: [11, 11, 11, 11, 11, 10, 10, 10, 10, 10],
};

function sum(nums: number[]): number {
  return nums.reduce((acc, n) => acc + n, 0);
}

function computeEvenSplit(total: number, buckets: number): number[] {
  const base = Math.floor(total / buckets);
  const rem = total % buckets;
  return Array.from({ length: buckets }, (_, i) => base + (i < rem ? 1 : 0));
}

function interleave(groups: string[], collocations: string[]): string[] {
  const out: string[] = [];
  let gi = 0;
  let ci = 0;
  while (gi < groups.length || ci < collocations.length) {
    // Mix 2 synonym groups then 1 collocation so each batch feels varied
    if (gi < groups.length) out.push(groups[gi++]);
    if (gi < groups.length) out.push(groups[gi++]);
    if (ci < collocations.length) out.push(collocations[ci++]);
  }
  return out;
}

export function buildSchedule(
  deck: {
    groups: ScheduleInputItem[];
    collocations: ScheduleInputItem[];
  },
  config: ScheduleConfig = DEFAULT_SCHEDULE_CONFIG
): GeneratedSchedule {
  const sortedGroups = [...deck.groups].sort((a, b) => a.no - b.no);
  const sortedCollocations = [...deck.collocations].sort((a, b) => a.no - b.no);

  const matchesDefault =
    sortedGroups.length === sum(config.groupSplit) &&
    sortedCollocations.length === sum(config.collocationSplit) &&
    config.groupSplit.length === config.newItemDays &&
    config.collocationSplit.length === config.newItemDays;

  const groupSplit = matchesDefault
    ? config.groupSplit
    : computeEvenSplit(sortedGroups.length, config.newItemDays);
  const collocationSplit = matchesDefault
    ? config.collocationSplit
    : computeEvenSplit(sortedCollocations.length, config.newItemDays);

  const days: DayPlan[] = [];
  let gCursor = 0;
  let cCursor = 0;

  for (let d = 1; d <= config.totalDays; d++) {
    if (d <= config.newItemDays) {
      const gCount = groupSplit[d - 1] ?? 0;
      const cCount = collocationSplit[d - 1] ?? 0;
      const gSlice = sortedGroups.slice(gCursor, gCursor + gCount).map((x) => x.id);
      const cSlice = sortedCollocations
        .slice(cCursor, cCursor + cCount)
        .map((x) => x.id);
      gCursor += gCount;
      cCursor += cCount;

      days.push({
        day: d,
        kind: "new",
        groupIds: gSlice,
        collocationIds: cSlice,
        itemIds: interleave(gSlice, cSlice),
      });
    } else if (d < config.totalDays) {
      days.push({
        day: d,
        kind: "consolidate",
        groupIds: [],
        collocationIds: [],
        itemIds: [],
      });
    } else {
      days.push({
        day: d,
        kind: "exam",
        groupIds: [],
        collocationIds: [],
        itemIds: [],
      });
    }
  }

  return {
    totalDays: config.totalDays,
    days,
    usedDefaultSplit: matchesDefault,
  };
}
