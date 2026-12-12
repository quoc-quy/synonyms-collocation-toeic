import type { Term } from "@/types/deck";

export interface TermOverride {
  text?: string;
  variants?: string[];
  note?: string;
  subLabel?: string;
}

export interface GroupOverride {
  removeTerms?: string[];
  splitSlashTerms?: Record<string, string[]>;
  termOverrides?: Record<string, TermOverride>;
  subLabels?: Record<string, string>;
  groupNote?: string;
  excludeCollocations?: string[];
  addCollocations?: string[];
}

export interface OverridesFile {
  groups: Record<string, GroupOverride>;
  collocations?: Record<
    string,
    {
      excludeGroups?: string[];
      addGroups?: string[];
    }
  >;
}

export interface NormalizationNote {
  groupId: string;
  no: number;
  raw: string;
  reason: string;
  resolution: string;
}

export interface NormalizedGroupResult {
  terms: Term[];
  coreCount: number;
  groupNote?: string;
  notes: NormalizationNote[];
}

const OPTIONAL_PARENS_RE = /^(.+?)\s*\((for|of|to|in|on|with|about|from)\)$/i;
const PLURAL_PARENS_RE = /^([a-zA-Z-]+)\((s|es)\)$/;
const GENERAL_PARENS_RE = /^(.+?)\s*\(([^)]+)\)$/;

function uniqueStrings(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    const clean = item.trim().replace(/\s+/g, " ");
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

/**
 * Expand slash expressions cleanly without guessing:
 * - "a b/ c" -> ["a b", "a c"] (shared prefix)
 * - "a/ b c d" where left has 1 word and right has >1 words -> ["a c d", "b c d"] if suffix shared (handled via rules/overrides)
 * - "make the most/ best of" -> ["make the most of", "make the best of"]
 * - "clothes/ clothing" -> ["clothes", "clothing"]
 */
export function expandSlashExpression(rawTerm: string): {
  variants: string[];
  ambiguous: boolean;
} {
  const trimmed = rawTerm.trim().replace(/\s+/g, " ");
  if (!trimmed.includes("/")) {
    return { variants: [trimmed], ambiguous: false };
  }

  // Pattern: prefix + alt1/alt2 + suffix (e.g., "make the most/ best of")
  const slashIdx = trimmed.indexOf("/");
  const leftPart = trimmed.slice(0, slashIdx).trim();
  const rightPart = trimmed.slice(slashIdx + 1).trim();

  const leftWords = leftPart.split(" ").filter(Boolean);
  const rightWords = rightPart.split(" ").filter(Boolean);

  // Case 1: Single word / Single word (e.g. "Clothes/ clothing", "skilled/skillful", "entryway/ entry", "fitting/ fit")
  if (leftWords.length === 1 && rightWords.length === 1) {
    return {
      variants: uniqueStrings([leftPart, rightPart]),
      ambiguous: false,
    };
  }

  // Case 2: Shared prefix + 1-word alternative on right (e.g. "Rely on/ upon", "free of cost/ charge", "put off/over", "Become valid/ effective", "vacant job/ position", "make available/ public")
  if (leftWords.length >= 2 && rightWords.length === 1) {
    const prefix = leftWords.slice(0, -1).join(" ");
    return {
      variants: uniqueStrings([leftPart, `${prefix} ${rightWords[0]}`]),
      ambiguous: false,
    };
  }

  // Case 3: 1-word alternative on left + shared suffix on right (e.g. "stand/step down", "give/ lend a hand")
  // Wait: "HR/ Human Resources" also has leftWords=1, rightWords=2! Mark ambiguous unless override handles it.
  if (leftWords.length === 1 && rightWords.length >= 2) {
    // Check if uppercase abbreviation like HR/ Human Resources
    if (leftPart === leftPart.toUpperCase() && leftPart.length <= 4) {
      return {
        variants: uniqueStrings([leftPart, rightPart]),
        ambiguous: true,
      };
    }
    const suffix = rightWords.slice(1).join(" ");
    return {
      variants: uniqueStrings([`${leftWords[0]} ${suffix}`, rightPart]),
      ambiguous: true,
    };
  }

  // Case 4: Prefix + alt1 / alt2 + suffix (e.g., "make the most/ best of")
  if (leftWords.length >= 2 && rightWords.length >= 2) {
    const prefix = leftWords.slice(0, -1).join(" ");
    const alt1 = leftWords[leftWords.length - 1];
    const alt2 = rightWords[0];
    const suffix = rightWords.slice(1).join(" ");
    return {
      variants: uniqueStrings([
        `${prefix} ${alt1} ${suffix}`,
        `${prefix} ${alt2} ${suffix}`,
      ]),
      ambiguous: true,
    };
  }

  return { variants: [trimmed], ambiguous: true };
}

export function normalizeSingleTerm(rawTerm: string): {
  term: Term;
  reportReason?: string;
} {
  const clean = rawTerm.trim().replace(/\s+/g, " ");

  // 1. Plural optional suffix: wage(s)
  const pluralMatch = clean.match(PLURAL_PARENS_RE);
  if (pluralMatch) {
    const base = pluralMatch[1];
    const suffix = pluralMatch[2];
    return {
      term: {
        text: clean.toLowerCase(),
        variants: uniqueStrings([base.toLowerCase(), `${base}${suffix}`.toLowerCase()]),
      },
      reportReason: `Ngoặc số nhiều tuỳ chọn: "${clean}" -> biến thể [${base}, ${base}${suffix}]`,
    };
  }

  // 2. Optional preposition: Except (for), Shortage (of), lack (of)
  const optMatch = clean.match(OPTIONAL_PARENS_RE);
  if (optMatch) {
    const base = optMatch[1].trim().toLowerCase();
    const prep = optMatch[2].trim().toLowerCase();
    return {
      term: {
        text: `${base} (${prep})`,
        variants: uniqueStrings([base, `${base} ${prep}`]),
      },
      reportReason: `Giới từ tuỳ chọn trong ngoặc: "${clean}" -> giữ hiển thị, bỏ ngoặc khi so khớp`,
    };
  }

  // 3. Descriptive / Vietnamese parenthetical note: luncheon (tiệc trưa), dimension (length & width)
  const genParenMatch = clean.match(GENERAL_PARENS_RE);
  if (genParenMatch) {
    const text = genParenMatch[1].trim().toLowerCase();
    const note = genParenMatch[2].trim();
    return {
      term: { text, note },
      reportReason: `Chú thích trong ngoặc: "${clean}" -> tách note "${note}"`,
    };
  }

  // 4. Slash expression
  if (clean.includes("/")) {
    const { variants, ambiguous } = expandSlashExpression(clean);
    const lowerVariants = variants.map((v) =>
      v === "HR" || v === "Human Resources" ? v : v.toLowerCase()
    );
    return {
      term: {
        text: lowerVariants[0],
        variants: lowerVariants.length > 1 ? lowerVariants : undefined,
      },
      reportReason: ambiguous
        ? `Cụm chứa dấu "/" cần đối chiếu overrides: "${clean}" -> [${lowerVariants.join(", ")}]`
        : `Tách biến thể dấu "/": "${clean}" -> [${lowerVariants.join(", ")}]`,
    };
  }

  return {
    term: {
      text: clean === "HR" ? "HR" : clean.toLowerCase(),
    },
  };
}

export function normalizeGroupTerms(
  raw: string,
  groupId: string,
  no: number,
  override?: GroupOverride
): NormalizedGroupResult {
  const rawParts = raw
    .split("=")
    .map((s) => s.trim())
    .filter(Boolean);

  const terms: Term[] = [];
  const notes: NormalizationNote[] = [];
  const removeSet = new Set(
    (override?.removeTerms ?? []).map((s) => s.toLowerCase().trim())
  );

  for (const part of rawParts) {
    const partLower = part.toLowerCase();

    // Check explicit removal (e.g., #171 "use up")
    if (removeSet.has(partLower)) {
      notes.push({
        groupId,
        no,
        raw: part,
        reason: "Bị loại bỏ theo overrides.json",
        resolution: override?.groupNote ?? "Đã bỏ khỏi danh sách từ đồng nghĩa",
      });
      continue;
    }

    // Check explicit split into multiple separate terms (e.g., #19 "pay/ payment")
    const splitTargets =
      override?.splitSlashTerms?.[part] ??
      override?.splitSlashTerms?.[partLower];
    if (splitTargets && splitTargets.length > 0) {
      for (const piece of splitTargets) {
        const subLabel =
          override?.subLabels?.[piece] ??
          override?.subLabels?.[piece.toLowerCase()];
        const t: Term = { text: piece };
        if (subLabel) t.subLabel = subLabel;
        terms.push(t);
      }
      notes.push({
        groupId,
        no,
        raw: part,
        reason: `Tách dấu "/" thành các từ riêng theo overrides.json`,
        resolution: splitTargets.join(" | "),
      });
      continue;
    }

    const { term, reportReason } = normalizeSingleTerm(part);

    // Apply per-term overrides if present
    const customOverride =
      override?.termOverrides?.[part] ??
      override?.termOverrides?.[partLower] ??
      override?.termOverrides?.[term.text] ??
      override?.termOverrides?.[term.text.toLowerCase()];

    if (customOverride) {
      if (customOverride.text !== undefined) term.text = customOverride.text;
      if (customOverride.variants !== undefined)
        term.variants = customOverride.variants;
      if (customOverride.note !== undefined) term.note = customOverride.note;
      if (customOverride.subLabel !== undefined)
        term.subLabel = customOverride.subLabel;
    }

    // Apply subLabel map if present (e.g., #129)
    const mappedSubLabel =
      override?.subLabels?.[part] ??
      override?.subLabels?.[partLower] ??
      override?.subLabels?.[term.text] ??
      override?.subLabels?.[term.text.toLowerCase()];
    if (mappedSubLabel) {
      term.subLabel = mappedSubLabel;
    }

    if (reportReason || customOverride?.note) {
      notes.push({
        groupId,
        no,
        raw: part,
        reason: reportReason ?? "Áp dụng ghi chú từ overrides.json",
        resolution:
          term.variants && term.variants.length > 1
            ? `${term.text} (biến thể: ${term.variants.join(", ")})${term.note ? ` — ${term.note}` : ""}`
            : `${term.text}${term.note ? ` — ghi chú: ${term.note}` : ""}`,
      });
    }

    terms.push(term);
  }

  const coreCount = terms.length >= 7 ? 5 : terms.length;
  return {
    terms,
    coreCount,
    groupNote: override?.groupNote,
    notes,
  };
}

export function getAcceptedStringsForTerm(term: Term): string[] {
  const base = term.text.replace(/\s*\([^)]*\)/g, "").trim();
  const candidates = [term.text, base, ...(term.variants ?? [])];
  return uniqueStrings(candidates);
}
