import fs from "node:fs";
import path from "node:path";
import type { GeneratedDeck, GeneratedSchedule, Story } from "../src/types/deck";
import { countOccurrences, parseStoryBody } from "../src/lib/text";

const ROOT = process.cwd();

function main() {
  const deckPath = path.join(ROOT, "src/data/generated/deck.json");
  const schedulePath = path.join(ROOT, "src/data/generated/schedule.json");

  if (!fs.existsSync(deckPath) || !fs.existsSync(schedulePath)) {
    console.error("Thiếu deck.json hoặc schedule.json. Hãy chạy npm run build:data trước.");
    process.exit(1);
  }

  const deck = JSON.parse(fs.readFileSync(deckPath, "utf-8")) as GeneratedDeck;
  const schedule = JSON.parse(
    fs.readFileSync(schedulePath, "utf-8")
  ) as GeneratedSchedule;

  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Check counts & ID continuity
  const groupNos = deck.groups.map((g) => g.no).sort((a, b) => a - b);
  const colNos = deck.collocations.map((c) => c.no).sort((a, b) => a - b);

  if (deck.groups.length !== 171) {
    warnings.push(`Số nhóm hiện tại là ${deck.groups.length} (mặc định ban đầu 171).`);
  }
  // Check continuity 12..182
  for (let expected = 12; expected <= 182; expected++) {
    if (!groupNos.includes(expected)) {
      errors.push(`Thiếu nhóm đồng nghĩa #${expected} trong khoảng bắt buộc 12–182.`);
    }
  }
  const missingSynPrefix: number[] = [];
  for (let i = 1; i <= 11; i++) {
    if (!groupNos.includes(i)) missingSynPrefix.push(i);
  }

  const missingColNumbers: number[] = [];
  for (let i = 1; i <= 120; i++) {
    if (!colNos.includes(i)) missingColNumbers.push(i);
  }
  const unexpectedMissingCols = missingColNumbers.filter((n) => n < 61 || n > 75);
  if (unexpectedMissingCols.length > 0) {
    errors.push(
      `Thiếu collocation ngoài khoảng 61–75: #${unexpectedMissingCols.join(", #")}`
    );
  }

  // Build valid ID lookup maps
  const groupById = new Map(deck.groups.map((g) => [g.id, g]));
  const colById = new Map(deck.collocations.map((c) => [c.id, c]));

  // 2. Validate group examples
  let totalTerms = 0;
  let termsWithExample = 0;
  let termsWithVi = 0;
  let anchorsWithExample = 0;

  for (const g of deck.groups) {
    totalTerms += g.terms.length;
    if (deck.examples[`${g.id}#0`]) anchorsWithExample++;
    for (let idx = 0; idx < g.terms.length; idx++) {
      const key = `${g.id}#${idx}`;
      const ex = deck.examples[key];
      if (!ex) continue;
      termsWithExample++;
      if (ex.vi && ex.vi.trim().length > 0) termsWithVi++;
      if (!ex.en.toLowerCase().includes(ex.surface.toLowerCase())) {
        errors.push(
          `Ví dụ ${key}: surface "${ex.surface}" không nằm trong câu "${ex.en}"`
        );
      }
    }
  }

  for (const key of Object.keys(deck.examples)) {
    const [gid, idxStr] = key.split("#");
    const g = groupById.get(gid);
    const idx = Number(idxStr);
    if (!g || !Number.isInteger(idx) || idx < 0 || idx >= g.terms.length) {
      errors.push(`Khoá ví dụ không hợp lệ trong examples.json: "${key}"`);
    }
  }

  // 3. Validate collocation cloze content
  let colsWithContent = 0;
  let colsWithVi = 0;
  for (const c of deck.collocations) {
    const entry = deck.collocationContent[c.id];
    if (!entry) continue;
    colsWithContent++;
    if (entry.sentenceVi && entry.sentenceVi.trim().length > 0) colsWithVi++;
    const occ = countOccurrences(entry.sentence, entry.answer);
    if (occ !== 1) {
      errors.push(
        `Collocation ${c.id} ("${c.phrase}"): answer "${entry.answer}" xuất hiện ${occ} lần (phải đúng 1 lần) trong "${entry.sentence}"`
      );
    }
    const lowerAnswer = entry.answer.toLowerCase();
    const distractorSet = new Set<string>();
    for (const d of entry.distractors) {
      const dl = d.toLowerCase().trim();
      if (!dl) {
        errors.push(`Collocation ${c.id}: distractor rỗng.`);
      }
      if (dl === lowerAnswer) {
        errors.push(`Collocation ${c.id}: distractor "${d}" trùng với answer.`);
      }
      if (distractorSet.has(dl)) {
        errors.push(`Collocation ${c.id}: distractor trùng lặp "${d}".`);
      }
      distractorSet.add(dl);
    }
  }

  for (const cid of Object.keys(deck.collocationContent)) {
    if (!colById.has(cid)) {
      errors.push(`Khoá không tồn tại trong collocations.json: "${cid}"`);
    }
  }

  // 4. Validate stories in data/content/stories/
  const storiesDir = path.join(ROOT, "data/content/stories");
  let storyCount = 0;
  if (fs.existsSync(storiesDir)) {
    const files = fs
      .readdirSync(storiesDir)
      .filter((f) => f.endsWith(".json"))
      .sort();
    for (const file of files) {
      storyCount++;
      const story = JSON.parse(
        fs.readFileSync(path.join(storiesDir, file), "utf-8")
      ) as Story;
      const tokens = parseStoryBody(story.body);
      const refs = tokens.filter((t) => t.type === "ref");
      if (refs.length === 0) {
        errors.push(`Truyện ${file}: không có tham chiếu từ mục tiêu [[...|id]].`);
      }
      for (const r of refs) {
        if (r.type !== "ref") continue;
        if (r.refId.startsWith("g")) {
          const [gid, idxStr] = r.refId.split("#");
          const g = groupById.get(gid);
          if (!g) {
            errors.push(`Truyện ${file}: tham chiếu nhóm không tồn tại "${r.refId}"`);
          } else if (idxStr !== undefined) {
            const idx = Number(idxStr);
            if (!Number.isInteger(idx) || idx < 0 || idx >= g.terms.length) {
              errors.push(
                `Truyện ${file}: vị trí từ không hợp lệ "${r.refId}" (nhóm có ${g.terms.length} từ)`
              );
            }
          }
        } else if (r.refId.startsWith("c")) {
          if (!colById.has(r.refId)) {
            errors.push(
              `Truyện ${file}: tham chiếu collocation không tồn tại "${r.refId}"`
            );
          }
        } else {
          errors.push(`Truyện ${file}: định dạng id không hợp lệ "${r.refId}"`);
        }
      }
      if (!Array.isArray(story.questions) || story.questions.length !== 3) {
        errors.push(
          `Truyện ${file}: phải có đúng 3 câu hỏi (hiện có ${story.questions?.length ?? 0}).`
        );
      }
    }
  }

  // 5. Check deck.json size (< 300KB)
  const deckSizeBytes = fs.statSync(deckPath).size;
  const deckSizeKb = deckSizeBytes / 1024;
  if (deckSizeKb >= 300) {
    warnings.push(
      `deck.json nặng ${deckSizeKb.toFixed(1)} KB (khuyến nghị < 300 KB).`
    );
  }

  // 6. Check schedule total matches deck
  const scheduledTotal = schedule.days.reduce(
    (sum, d) => sum + d.itemIds.length,
    0
  );
  if (scheduledTotal !== deck.meta.totalItems) {
    errors.push(
      `Lịch có ${scheduledTotal} mục, không khớp với deck (${deck.meta.totalItems} mục).`
    );
  }

  // Print coverage report
  console.log("=== BÁO CÁO KIỂM TRA DỮ LIỆU TOEIC 14 ===");
  console.log(
    `Nhóm đồng nghĩa : ${deck.groups.length} (thiếu #1–11: ${missingSynPrefix.length} mục — dự kiến bổ sung sau)`
  );
  console.log(
    `Collocation     : ${deck.collocations.length} (thiếu #61–75: ${missingColNumbers.length} mục — dự kiến bổ sung sau)`
  );
  console.log(
    `Ví dụ từ chính  : ${anchorsWithExample}/${deck.groups.length} nhóm`
  );
  console.log(`Ví dụ toàn bộ từ: ${termsWithExample}/${totalTerms} từ (dịch Việt: ${termsWithVi}/${totalTerms})`);
  console.log(
    `Cloze collocation: ${colsWithContent}/${deck.collocations.length} cụm (dịch Việt: ${colsWithVi}/${deck.collocations.length})`
  );
  console.log(
    `Ghi chú ngữ pháp: ${Object.keys(deck.grammarNotes).length} mục`
  );
  console.log(`Truyện ngắn     : ${storyCount}/14 truyện`);
  console.log(`Kích thước deck : ${deckSizeKb.toFixed(1)} KB`);

  for (const w of warnings) {
    console.warn(`[Cảnh báo] ${w}`);
  }

  if (errors.length > 0) {
    console.error(`\n[LỖI] Phát hiện ${errors.length} lỗi:`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log("\n[OK] Toàn bộ kiểm tra dữ liệu đều hợp lệ.");
}

main();
