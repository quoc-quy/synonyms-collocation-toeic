import { describe, expect, it } from "vitest";
import deckJson from "@/data/generated/deck.json";
import scheduleJson from "@/data/generated/schedule.json";
import type { GeneratedDeck, GeneratedSchedule } from "@/types/deck";
import { addDays, planDayNumber } from "./dates";
import {
  applyFinalExamResult,
  buildReviewQueue,
  createLearnedItem,
  getDueItems,
  requeueWrongCard,
  reviewItem,
} from "./srs";
import {
  buildReviewQuestion,
  generateMatchRound,
  generateOddOneOutRound,
  generatePart5ClozeRounds,
  generateTestQuestions,
  gradeReviewAnswer,
} from "./quiz";
import {
  createInitialState,
  exportBackupJson,
  parseBackupJson,
  recordGameOutcome,
} from "./storage";
import { isStoryUnlocked, loadStoryByDay } from "./stories";

const deck = deckJson as unknown as GeneratedDeck;
const schedule = scheduleJson as unknown as GeneratedSchedule;

describe("end-to-end 14-day learner flow", () => {
  it("completes quick assess -> learn Day 1 -> next-day review -> 3 games -> story -> Day 14 exam -> export/import", async () => {
    const startDate = "2026-06-01";
    let state = createInitialState(startDate);
    const day1 = schedule.days[0];
    expect(day1.itemIds).toHaveLength(28);

    // 1. Quick assess & learn Day 1 (mark first 3 as 'know', rest as 'unknown')
    for (let i = 0; i < day1.itemIds.length; i++) {
      const id = day1.itemIds[i];
      const group = deck.groups.find((g) => g.id === id);
      const totalTerms = group?.terms.length ?? 1;
      state.items[id] = createLearnedItem(
        id,
        startDate,
        startDate,
        i < 3 ? "know" : "unknown",
        totalTerms
      );
    }
    state.batchesCompleted.push(1);
    expect(Object.keys(state.items)).toHaveLength(28);
    expect(isStoryUnlocked(1, state.batchesCompleted)).toBe(true);
    expect(isStoryUnlocked(2, state.batchesCompleted)).toBe(false);

    // 2. Simulate Day 2 -> 25 cards should be due (the 3 'know' cards are due on Day 4)
    const day2Date = addDays(startDate, 1);
    expect(planDayNumber(startDate, day2Date)).toBe(2);
    const dueDay2 = getDueItems(state.items, day2Date);
    expect(dueDay2).toHaveLength(25);

    // Review queue: answer card 0 wrong (requeues after 4), answer remaining right
    let queue = buildReviewQueue(dueDay2);
    const firstId = queue[0].itemId;
    const wrongRes = reviewItem(state.items[firstId], false, day2Date, startDate, 5);
    state.items[firstId] = wrongRes.item;
    queue = requeueWrongCard(queue, 0, firstId, 4);
    expect(queue[5]).toEqual({ itemId: firstId, isRetry: true });

    // Large group g23 (7 terms) should unlock all 7 terms on first correct review
    expect(state.items.g23.unlocked).toBe(5);
    const unlockRes = reviewItem(state.items.g23, true, day2Date, startDate, 7);
    expect(unlockRes.newlyUnlocked).toBe(true);
    expect(unlockRes.item.unlocked).toBe(7);
    state.items.g23 = unlockRes.item;

    // 3. Play all 3 mini-games using learned items
    const learnedGroups = deck.groups.filter((g) => Boolean(state.items[g.id]));
    const learnedCols = deck.collocations.filter((c) => Boolean(state.items[c.id]));
    const todayIds = new Set(day1.itemIds);

    const matchRound = generateMatchRound(learnedGroups, state.items, todayIds);
    expect(matchRound?.pairs).toHaveLength(5);

    const oddRound = generateOddOneOutRound(
      learnedGroups,
      deck.groups,
      state.items,
      todayIds
    );
    expect(oddRound?.options).toHaveLength(4);

    const clozeRounds = generatePart5ClozeRounds(
      learnedCols,
      new Set(learnedGroups.map((g) => g.id)),
      deck,
      state.items,
      todayIds,
      10
    );
    expect(clozeRounds).toHaveLength(10);

    state = recordGameOutcome(
      state,
      "cloze",
      clozeRounds.map((r) => ({ itemId: r.itemId, correct: true })),
      day2Date
    );
    expect(state.gameStats.roundsPlayed).toBe(1);

    // 4. Load Day 1 story dynamically & verify 3 questions
    const story1 = await loadStoryByDay(1);
    expect(story1).not.toBeNull();
    expect(story1!.questions).toHaveLength(3);

    // 5. Simulate Day 14 comprehensive exam
    const day14Date = addDays(startDate, 13);
    expect(planDayNumber(startDate, day14Date)).toBe(14);
    const examQuestions = generateTestQuestions(20, deck, state);
    expect(examQuestions).toHaveLength(20);
    for (const eq of examQuestions) {
      const q = eq.question;
      const ans =
        q.kind === "single-choice"
          ? q.correctAnswer
          : q.kind === "multi-select"
            ? q.correctAnswers
            : q.displayAnswer;
      expect(gradeReviewAnswer(q, ans)).toBe(true);
      state.items[q.itemId] = applyFinalExamResult(
        state.items[q.itemId],
        true,
        day14Date,
        5
      );
    }

    // 6. Verify step >= 2 context fill-in-the-blank works for group & collocation
    const ctxGroupQ = buildReviewQuestion("g13", 2, deck, state.items.g13);
    expect(ctxGroupQ?.kind).toBe("fill-blank");
    const ctxColQ = buildReviewQuestion("c1", 2, deck, state.items.c1);
    expect(ctxColQ?.kind).toBe("fill-blank");

    // 7. Export & re-import backup produces exact deep equality
    const exported = exportBackupJson(state);
    const reimported = parseBackupJson(exported);
    expect(reimported.ok).toBe(true);
    if (reimported.ok) {
      expect(reimported.state).toEqual(state);
    }
  });
});
