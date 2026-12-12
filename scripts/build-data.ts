import ExcelJS from "exceljs";
import fs from "node:fs";
import path from "node:path";
import type {
  Collocation,
  CollocationContent,
  ExampleMap,
  GeneratedDeck,
  GrammarNotesMap,
  Group,
  Pos,
} from "../src/types/deck";
import {
  normalizeGroupTerms,
  type NormalizationNote,
  type OverridesFile,
} from "../src/lib/normalize";
import { buildSchedule } from "../src/lib/schedule";

const ROOT = process.cwd();
const VALID_POS = new Set<Pos>([
  "n",
  "v",
  "adj",
  "adv",
  "prep",
  "conj",
  "adj/adv",
  "v/adj",
]);

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "at",
  "by",
  "from",
  "as",
  "is",
  "be",
  "not",
  "or",
  "and",
  "one",
  "no",
  "up",
  "out",
  "off",
  "over",
  "down",
  "into",
  "make",
  "take",
  "give",
  "come",
  "keep",
  "stay",
  "good",
  "well",
  "more",
  "most",
  "best",
  "part",
  "time",
  "year",
  "each",
]);

function readJsonOrDefault<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as T;
}

function cellText(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object" && "richText" in val && Array.isArray(val.richText)) {
    return val.richText.map((r) => r.text).join("").trim();
  }
  return String(val).trim();
}

function extractMatchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

async function readSynonymsExcel(filePath: string): Promise<
  { no: number; raw: string; pos: Pos; vi: string }[]
> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet("Sheet1") ?? wb.worksheets[0];
  if (!sheet) throw new Error(`Missing worksheet in ${filePath}`);

  const rows: { no: number; raw: string; pos: Pos; vi: string }[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const noStr = cellText(row.getCell(1).value);
    const raw = cellText(row.getCell(2).value);
    const posStr = cellText(row.getCell(3).value) as Pos;
    const vi = cellText(row.getCell(4).value);
    if (!noStr || !raw) return;
    const no = Number(noStr);
    if (!Number.isInteger(no)) {
      throw new Error(`Invalid group number "${noStr}" at row ${rowNumber}`);
    }
    if (!VALID_POS.has(posStr)) {
      throw new Error(`Invalid POS "${posStr}" for group #${no}`);
    }
    rows.push({ no, raw, pos: posStr, vi });
  });
  return rows.sort((a, b) => a.no - b.no);
}

async function readCollocationsExcel(filePath: string): Promise<
  { no: number; phrase: string; vi: string }[]
> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet("Sheet1") ?? wb.worksheets[0];
  if (!sheet) throw new Error(`Missing worksheet in ${filePath}`);

  const rows: { no: number; phrase: string; vi: string }[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const noStr = cellText(row.getCell(1).value);
    const phrase = cellText(row.getCell(2).value);
    const vi = cellText(row.getCell(3).value);
    if (!noStr || !phrase) return;
    const no = Number(noStr);
    if (!Number.isInteger(no)) {
      throw new Error(`Invalid collocation number "${noStr}" at row ${rowNumber}`);
    }
    rows.push({ no, phrase, vi });
  });
  return rows.sort((a, b) => a.no - b.no);
}

function buildCrossLinks(
  groups: Group[],
  collocations: Collocation[],
  overrides: OverridesFile
): void {
  const tokenToGroupIds = new Map<string, Set<string>>();
  for (const g of groups) {
    for (const term of g.terms) {
      const strs = [term.text, ...(term.variants ?? [])];
      for (const s of strs) {
        for (const tok of extractMatchTokens(s)) {
          const set = tokenToGroupIds.get(tok) ?? new Set<string>();
          set.add(g.id);
          tokenToGroupIds.set(tok, set);
        }
      }
    }
  }

  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const colToGroups = new Map<string, Set<string>>();

  for (const c of collocations) {
    const matched = new Set<string>();
    for (const tok of extractMatchTokens(c.phrase)) {
      const gIds = tokenToGroupIds.get(tok);
      if (gIds) {
        for (const gid of gIds) matched.add(gid);
      }
    }

    const cOverride = overrides.collocations?.[c.id];
    for (const ex of cOverride?.excludeGroups ?? []) {
      matched.delete(ex);
    }
    for (const add of cOverride?.addGroups ?? []) {
      if (groupMap.has(add)) matched.add(add);
    }

    // Also respect group-side exclusions/additions
    for (const gid of [...matched]) {
      if (overrides.groups[gid]?.excludeCollocations?.includes(c.id)) {
        matched.delete(gid);
      }
    }
    for (const [gid, gOv] of Object.entries(overrides.groups)) {
      if (gOv.addCollocations?.includes(c.id) && groupMap.has(gid)) {
        matched.add(gid);
      }
    }

    colToGroups.set(c.id, matched);
    c.relatedGroupIds = [...matched].sort(
      (a, b) => Number(a.slice(1)) - Number(b.slice(1))
    );
  }

  for (const g of groups) {
    const related: string[] = [];
    for (const c of collocations) {
      if (colToGroups.get(c.id)?.has(g.id)) {
        related.push(c.id);
      }
    }
    g.relatedCollocationIds = related.sort(
      (a, b) => Number(a.slice(1)) - Number(b.slice(1))
    );
  }
}

function writeNormalizationReport(
  notes: NormalizationNote[],
  groups: Group[],
  collocations: Collocation[],
  outPath: string
): void {
  const lines: string[] = [
    "# Báo cáo chuẩn hóa dữ liệu (Normalization Report)",
    "",
    `Sinh tự động bởi \`scripts/build-data.ts\`. Tổng số nhóm: **${groups.length}**, tổng số collocation: **${collocations.length}**.`,
    "",
    "## Các dòng chứa dấu `/`, ngoặc `()` hoặc ghi chú từ `overrides.json`",
    "",
    "| ID | # | Chuỗi gốc | Lý do | Cách xử lý |",
    "| --- | --- | --- | --- | --- |",
  ];

  for (const n of notes) {
    lines.push(
      `| \`${n.groupId}\` | #${n.no} | \`${n.raw.replace(/\|/g, "\\|")}\` | ${n.reason.replace(/\|/g, "\\|")} | ${n.resolution.replace(/\|/g, "\\|")} |`
    );
  }

  lines.push(
    "",
    "## Liên kết chéo đã xác nhận (Collocation ↔ Nhóm đồng nghĩa)",
    "",
    "| Collocation | Cụm từ | Nhóm liên quan |",
    "| --- | --- | --- |"
  );
  for (const c of collocations) {
    if (c.relatedGroupIds.length > 0) {
      lines.push(
        `| \`${c.id}\` | ${c.phrase} | ${c.relatedGroupIds.join(", ")} |`
      );
    }
  }

  fs.writeFileSync(outPath, lines.join("\n") + "\n", "utf-8");
}

async function main() {
  const synPath = path.join(ROOT, "data/source/synonyms.xlsx");
  const colPath = path.join(ROOT, "data/source/collocation.xlsx");
  const overridesPath = path.join(ROOT, "data/overrides.json");

  const rawGroups = await readSynonymsExcel(synPath);
  const rawCols = await readCollocationsExcel(colPath);
  const overrides = readJsonOrDefault<OverridesFile>(overridesPath, {
    groups: {},
  });

  const examples = readJsonOrDefault<ExampleMap>(
    path.join(ROOT, "data/content/examples.json"),
    {}
  );
  const collocationContent = readJsonOrDefault<CollocationContent>(
    path.join(ROOT, "data/content/collocations.json"),
    {}
  );
  const grammarNotes = readJsonOrDefault<GrammarNotesMap>(
    path.join(ROOT, "data/content/grammar-notes.json"),
    {}
  );

  const reportNotes: NormalizationNote[] = [];

  const groups: Group[] = rawGroups.map((row) => {
    const id = `g${row.no}`;
    const norm = normalizeGroupTerms(
      row.raw,
      id,
      row.no,
      overrides.groups[id]
    );
    reportNotes.push(...norm.notes);
    return {
      id,
      no: row.no,
      raw: row.raw,
      pos: row.pos,
      vi: row.vi,
      terms: norm.terms,
      coreCount: norm.coreCount,
      day: 1,
      relatedCollocationIds: [],
      ...(norm.groupNote ? { note: norm.groupNote } : {}),
    };
  });

  const collocations: Collocation[] = rawCols.map((row) => ({
    id: `c${row.no}`,
    no: row.no,
    phrase: row.phrase,
    vi: row.vi,
    day: 1,
    relatedGroupIds: [],
  }));

  buildCrossLinks(groups, collocations, overrides);

  const schedule = buildSchedule({ groups, collocations });
  if (!schedule.usedDefaultSplit) {
    console.warn(
      `[build:data] Cảnh báo: Tổng số mục (${groups.length} nhóm, ${collocations.length} collocation) khác cấu hình mặc định (171/105). Đã tự động chia đều ra 10 ngày.`
    );
  }

  const dayById = new Map<string, number>();
  for (const dp of schedule.days) {
    for (const id of dp.itemIds) {
      dayById.set(id, dp.day);
    }
  }
  for (const g of groups) g.day = dayById.get(g.id) ?? 1;
  for (const c of collocations) c.day = dayById.get(c.id) ?? 1;

  const deck: GeneratedDeck = {
    meta: {
      generatedAt: new Date().toISOString(),
      groupCount: groups.length,
      collocationCount: collocations.length,
      totalItems: groups.length + collocations.length,
      aiUnreviewed: true,
    },
    groups,
    collocations,
    examples,
    collocationContent,
    grammarNotes,
  };

  const outDir = path.join(ROOT, "src/data/generated");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "deck.json"),
    JSON.stringify(deck, null, 2) + "\n",
    "utf-8"
  );
  fs.writeFileSync(
    path.join(outDir, "schedule.json"),
    JSON.stringify(schedule, null, 2) + "\n",
    "utf-8"
  );
  writeNormalizationReport(
    reportNotes,
    groups,
    collocations,
    path.join(ROOT, "data/normalization-report.md")
  );

  const deckSizeKb = (
    fs.statSync(path.join(outDir, "deck.json")).size / 1024
  ).toFixed(1);
  console.log(
    `[build:data] Xong: ${groups.length} nhóm + ${collocations.length} collocation = ${deck.meta.totalItems} mục. deck.json = ${deckSizeKb} KB.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
