import { describe, expect, it } from "vitest";
import { buildSchedule } from "./schedule";
import deck from "@/data/generated/deck.json";
import type { GeneratedDeck } from "@/types/deck";

const generatedDeck = deck as unknown as GeneratedDeck;

describe("buildSchedule", () => {
  it("matches the exact 14-day table in spec Section 7 for the 171+105 deck", () => {
    const schedule = buildSchedule({
      groups: generatedDeck.groups,
      collocations: generatedDeck.collocations,
    });

    expect(schedule.totalDays).toBe(14);
    expect(schedule.usedDefaultSplit).toBe(true);
    expect(schedule.days).toHaveLength(14);

    const expected: {
      day: number;
      kind: "new" | "consolidate" | "exam";
      groupRange?: [number, number, number]; // first, last, count
      colRange?: [number, number, number];
      totalNew: number;
    }[] = [
      { day: 1, kind: "new", groupRange: [12, 28, 17], colRange: [1, 11, 11], totalNew: 28 },
      { day: 2, kind: "new", groupRange: [29, 45, 17], colRange: [12, 22, 11], totalNew: 28 },
      { day: 3, kind: "new", groupRange: [46, 62, 17], colRange: [23, 33, 11], totalNew: 28 },
      { day: 4, kind: "new", groupRange: [63, 79, 17], colRange: [34, 44, 11], totalNew: 28 },
      { day: 5, kind: "new", groupRange: [80, 96, 17], colRange: [45, 55, 11], totalNew: 28 },
      { day: 6, kind: "new", groupRange: [97, 113, 17], colRange: [56, 80, 10], totalNew: 27 },
      { day: 7, kind: "new", groupRange: [114, 130, 17], colRange: [81, 90, 10], totalNew: 27 },
      { day: 8, kind: "new", groupRange: [131, 147, 17], colRange: [91, 100, 10], totalNew: 27 },
      { day: 9, kind: "new", groupRange: [148, 164, 17], colRange: [101, 110, 10], totalNew: 27 },
      { day: 10, kind: "new", groupRange: [165, 182, 18], colRange: [111, 120, 10], totalNew: 28 },
      { day: 11, kind: "consolidate", totalNew: 0 },
      { day: 12, kind: "consolidate", totalNew: 0 },
      { day: 13, kind: "consolidate", totalNew: 0 },
      { day: 14, kind: "exam", totalNew: 0 },
    ];

    for (const exp of expected) {
      const actual = schedule.days[exp.day - 1];
      expect(actual.day).toBe(exp.day);
      expect(actual.kind).toBe(exp.kind);
      expect(actual.itemIds).toHaveLength(exp.totalNew);

      if (exp.groupRange) {
        const [first, last, count] = exp.groupRange;
        expect(actual.groupIds).toHaveLength(count);
        expect(actual.groupIds[0]).toBe(`g${first}`);
        expect(actual.groupIds[actual.groupIds.length - 1]).toBe(`g${last}`);
      } else {
        expect(actual.groupIds).toHaveLength(0);
      }

      if (exp.colRange) {
        const [first, last, count] = exp.colRange;
        expect(actual.collocationIds).toHaveLength(count);
        expect(actual.collocationIds[0]).toBe(`c${first}`);
        expect(actual.collocationIds[actual.collocationIds.length - 1]).toBe(`c${last}`);
      } else {
        expect(actual.collocationIds).toHaveLength(0);
      }
    }

    // Day 6 collocations specifically span 56..60 and 76..80
    expect(schedule.days[5].collocationIds).toEqual([
      "c56", "c57", "c58", "c59", "c60", "c76", "c77", "c78", "c79", "c80",
    ]);
  });

  it("evenly splits 182 groups + 120 collocations (302 total) with no duplicates or missing items", () => {
    const groups = Array.from({ length: 182 }, (_, i) => ({
      id: `g${i + 1}`,
      no: i + 1,
    }));
    const collocations = Array.from({ length: 120 }, (_, i) => ({
      id: `c${i + 1}`,
      no: i + 1,
    }));

    const schedule = buildSchedule({ groups, collocations });
    expect(schedule.usedDefaultSplit).toBe(false);

    const allIds = schedule.days.flatMap((d) => d.itemIds);
    expect(allIds).toHaveLength(302);
    expect(new Set(allIds).size).toBe(302);

    // 182 across 10 days -> first 2 days get 19, next 8 get 18
    expect(schedule.days[0].groupIds).toHaveLength(19);
    expect(schedule.days[1].groupIds).toHaveLength(19);
    expect(schedule.days[2].groupIds).toHaveLength(18);
    // 120 across 10 days -> 12 per day
    for (let d = 0; d < 10; d++) {
      expect(schedule.days[d].collocationIds).toHaveLength(12);
    }
    for (let d = 10; d < 14; d++) {
      expect(schedule.days[d].itemIds).toHaveLength(0);
    }
  });
});
