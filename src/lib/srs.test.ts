import { describe, expect, it } from "vitest";
import {
  applyFinalExamResult,
  buildReviewQueue,
  createLearnedItem,
  requeueWrongCard,
  reviewItem,
} from "./srs";

describe("srs algorithm", () => {
  const startDate = "2026-05-01"; // Day 14 = 2026-05-14

  it("schedules on-time reviews at +1, +3, +7 days and clamps to finalDate", () => {
    const learned = createLearnedItem("g12", "2026-05-01", startDate, "unknown", 5);
    expect(learned.step).toBe(0);
    expect(learned.due).toBe("2026-05-02"); // +1

    const r1 = reviewItem(learned, true, "2026-05-02", startDate, 5);
    expect(r1.item.step).toBe(1);
    expect(r1.item.due).toBe("2026-05-04"); // +3 from May 1

    const r2 = reviewItem(r1.item, true, "2026-05-04", startDate, 5);
    expect(r2.item.step).toBe(2);
    expect(r2.item.due).toBe("2026-05-08"); // +7 from May 1

    const r3 = reviewItem(r2.item, true, "2026-05-08", startDate, 5);
    expect(r3.item.step).toBe(3);
    // May 8 + 8 = May 16 > May 14 -> clamped to May 14
    expect(r3.item.due).toBe("2026-05-14");
  });

  it("supports quick assessment 'know' jumping straight to step 1 (+3 days)", () => {
    const known = createLearnedItem("g13", "2026-05-01", startDate, "know", 4);
    expect(known.step).toBe(1);
    expect(known.due).toBe("2026-05-04");
  });

  it("resets step to 0, increments lapses, sets due to tomorrow on wrong answer, and requeues after >=4 cards", () => {
    const item = createLearnedItem("g14", "2026-05-01", startDate, "know", 5);
    const wrong = reviewItem(item, false, "2026-05-04", startDate, 5);
    expect(wrong.item.step).toBe(0);
    expect(wrong.item.due).toBe("2026-05-05");
    expect(wrong.item.lapses).toBe(1);

    const queue = buildReviewQueue([
      { ...item, id: "g14" },
      { ...item, id: "g15" },
      { ...item, id: "g16" },
      { ...item, id: "g17" },
      { ...item, id: "g18" },
      { ...item, id: "g19" },
    ]);
    const updatedQueue = requeueWrongCard(queue, 0, "g14", 4);
    expect(updatedQueue[5]).toEqual({ itemId: "g14", isRetry: true });
  });

  it("unlocks remaining terms of large groups (>=7) on first correct review", () => {
    const large = createLearnedItem("g50", "2026-05-01", startDate, "unknown", 9);
    expect(large.unlocked).toBe(5);

    const firstRight = reviewItem(large, true, "2026-05-02", startDate, 9);
    expect(firstRight.newlyUnlocked).toBe(true);
    expect(firstRight.item.unlocked).toBe(9);

    const secondRight = reviewItem(firstRight.item, true, "2026-05-04", startDate, 9);
    expect(secondRight.newlyUnlocked).toBe(false);
    expect(secondRight.item.unlocked).toBe(9);
  });

  it("applies Day 14 comprehensive exam rules and continues without deadline after Day 14", () => {
    const item = createLearnedItem("g12", "2026-05-01", startDate, "unknown", 5);
    const passed = applyFinalExamResult(item, true, "2026-05-14", 5);
    expect(passed.mastered).toBe(true);
    expect(passed.weak).toBe(false);
    expect(passed.due).toBe("2026-05-22"); // +8 days, no longer clamped

    const failed = applyFinalExamResult(item, false, "2026-05-14", 5);
    expect(failed.mastered).toBe(false);
    expect(failed.weak).toBe(true);
    expect(failed.step).toBe(1);
    expect(failed.due).toBe("2026-05-15");

    // Review after finalDate is NOT clamped
    const postReview = reviewItem(passed, true, "2026-05-22", startDate, 5);
    expect(postReview.item.due).toBe("2026-06-07"); // +16 days
  });
});
