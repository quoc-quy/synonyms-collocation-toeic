import { describe, expect, it } from "vitest";
import { getAcceptedStringsForTerm, normalizeGroupTerms } from "./normalize";
import overridesJson from "../../data/overrides.json";
import type { OverridesFile } from "./normalize";

const overrides = overridesJson as unknown as OverridesFile;

describe("normalizeGroupTerms", () => {
  it("handles plural parentheses and split slash terms in #19", () => {
    const res = normalizeGroupTerms(
      "Salary = wage(s) = pay/ payment = stipend",
      "g19",
      19,
      overrides.groups.g19
    );
    expect(res.terms.map((t) => t.text)).toEqual([
      "salary",
      "wage(s)",
      "pay",
      "payment",
      "stipend",
    ]);
    expect(res.terms[1].variants).toEqual(["wage", "wages"]);
  });

  it("expands shared-prefix slash expressions in #56", () => {
    const res = normalizeGroupTerms(
      "Rely on/ upon = depend on/ upon = count on",
      "g56",
      56,
      overrides.groups.g56
    );
    expect(res.terms[0].text).toBe("rely on");
    expect(res.terms[0].variants).toEqual(["rely on", "rely upon"]);
    expect(res.terms[1].variants).toEqual(["depend on", "depend upon"]);
  });

  it("separates parenthetical notes vs optional prepositions (#32, #92, #100)", () => {
    const g32 = normalizeGroupTerms(
      "Except (for) = other than = apart from",
      "g32",
      32
    );
    expect(g32.terms[0].text).toBe("except (for)");
    expect(getAcceptedStringsForTerm(g32.terms[0])).toContain("except");
    expect(getAcceptedStringsForTerm(g32.terms[0])).toContain("except for");

    const g92 = normalizeGroupTerms(
      "Measurement = size = dimension (length & width)",
      "g92",
      92
    );
    expect(g92.terms[2].text).toBe("dimension");
    expect(g92.terms[2].note).toBe("length & width");

    const g100 = normalizeGroupTerms(
      "Banquet = luncheon (tiệc trưa) = party",
      "g100",
      100
    );
    expect(g100.terms[1].text).toBe("luncheon");
    expect(g100.terms[1].note).toBe("tiệc trưa");
  });

  it("removes 'use up' and records groupNote on #171", () => {
    const g171 = normalizeGroupTerms(
      "Take advantage of = make the most/ best of = use up",
      "g171",
      171,
      overrides.groups.g171
    );
    expect(g171.terms.map((t) => t.text)).toEqual([
      "take advantage of",
      "make the most of",
    ]);
    expect(g171.terms[1].variants).toEqual([
      "make the most of",
      "make the best of",
    ]);
    expect(g171.groupNote).toContain("use up");
  });

  it("assigns two distinct subLabels on #129", () => {
    const g129 = normalizeGroupTerms(
      "Launch = release = introduce = make available/ public = reveal = disclose = divulge",
      "g129",
      129,
      overrides.groups.g129
    );
    expect(g129.terms.slice(0, 4).every((t) => t.subLabel === "ra mắt, phát hành")).toBe(true);
    expect(g129.terms.slice(4).every((t) => t.subLabel === "tiết lộ")).toBe(true);
    expect(g129.coreCount).toBe(5);
  });
});
