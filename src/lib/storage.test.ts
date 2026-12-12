import { describe, expect, it } from "vitest";
import {
  createInitialState,
  exportBackupJson,
  parseBackupJson,
  recordGameOutcome,
  updateStreak,
} from "./storage";
import { createLearnedItem } from "./srs";
import { isCloseAnswer, parseStoryBody, stripVietnamese } from "./text";

describe("storage and text utilities", () => {
  it("exports and re-imports identical state via Zod validation", () => {
    let state = createInitialState("2026-05-01");
    state.items.g12 = createLearnedItem("g12", "2026-05-01", "2026-05-01", "unknown", 5);
    state.batchesCompleted.push(1);
    state = updateStreak(state, "2026-05-01");

    const json = exportBackupJson(state);
    const parsed = parseBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state).toEqual(state);
      expect(parsed.summary.learnedCount).toBe(1);
      expect(parsed.summary.batchesCompleted).toBe(1);
    }
  });

  it("rejects malformed backup JSON with clear Vietnamese error", () => {
    const bad = parseBackupJson('{"schemaVersion": 99}');
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error).toContain("TOEIC 14");
    }
  });

  it("marks item weak when accuracy < 60% in last 3 game attempts without changing SRS step", () => {
    let state = createInitialState("2026-05-01");
    state.items.g12 = createLearnedItem("g12", "2026-05-01", "2026-05-01", "know", 5);
    expect(state.items.g12.step).toBe(1);

    state = recordGameOutcome(
      state,
      "match",
      [
        { itemId: "g12", correct: false },
        { itemId: "g12", correct: true },
        { itemId: "g12", correct: false },
      ],
      "2026-05-02"
    );
    expect(state.items.g12.weak).toBe(true);
    expect(state.items.g12.step).toBe(1); // unchanged!
  });

  it("strips Vietnamese diacritics, allows 1-char typo for >=5 chars, and parses story tokens", () => {
    expect(stripVietnamese("Hóa đơn miễn phí đặc biệt")).toBe("hoa don mien phi dac biet");
    expect(isCloseAnswer("invoce", ["invoice"])).toBe(true); // 1 char missing on 7-char word
    expect(isCloseAnswer("invc", ["invoice"])).toBe(false);
    expect(isCloseAnswer("bll", ["bill"])).toBe(false); // length 4 -> exact required

    const tokens = parseStoryBody("We [[reached an agreement|c36]] to [[supply|g13#1]] parts.");
    expect(tokens).toEqual([
      { type: "text", value: "We " },
      { type: "ref", surface: "reached an agreement", refId: "c36" },
      { type: "text", value: " to " },
      { type: "ref", surface: "supply", refId: "g13#1" },
      { type: "text", value: " parts." },
    ]);
  });
});
