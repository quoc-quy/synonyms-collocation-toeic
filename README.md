# TOEIC 14

Ứng dụng web tĩnh học **276 mục từ vựng TOEIC** (171 nhóm từ đồng nghĩa + 105 collocation) theo lộ trình **14 ngày** bằng Next.js (App Router, TypeScript strict, Tailwind CSS v4, `output: 'export'`).

---

## 1. Tính năng chính

- **Lộ trình 14 ngày (`/`)**: 10 ngày học mới (27–28 mục/ngày), 3 ngày củng cố, ngày 14 kiểm tra tổng hợp. Kèm dải 14 ngày, nút hành động ưu tiên duy nhất và **Bản đồ 276 mục** phân biệt trạng thái bằng màu sắc lẫn ký hiệu.
- **Học mới (`/learn/[day]`)**: Đánh giá nhanh (`Biết rõ` / `Mơ hồ` / `Chưa biết`), thẻ nhóm với ký hiệu `=` mở dần từng từ và câu ví dụ công sở, thẻ đối chiếu ngữ pháp/họ từ, thẻ collocation với ký hiệu `+` kèm điền nhanh, và con dấu đóng ngày khi hoàn thành.
- **Ôn tập giãn cách (`/review`)**: Thuật toán SRS tự viết (`GAPS = [1, 2, 4, 8, 16]`, mốc +1/+3/+7 ngày, kéo hạn chót về ngày 14, nhóm ≥ 7 từ mở dần từ mở rộng sau lần ôn đúng đầu tiên, sai hỏi lại trong phiên sau ≥ 4 thẻ). Hỗ trợ phím tắt `1`–`4`, `Enter`, `Space`.
- **Ba trò chơi củng cố (`/games`)**: Ghép đồng nghĩa, Tìm từ lạc nhóm, Điền chỗ trống kiểu Part 5 (10 vòng/lượt, ưu tiên mục hôm nay ×3 và mục yếu ×2).
- **14 truyện ngắn công sở (`/story/[day]`)**: Nạp động theo ngày, từ mục tiêu đánh dấu bút dạ quang (bấm mở giải nghĩa & phát âm), chỉnh cỡ chữ, tóm tắt tiếng Việt và 3 câu hỏi cuối truyện.
- **Tổng kiểm tra (`/test`)**: Chọn 20 / 50 / 100 câu, đồng hồ tuỳ chọn, báo cáo theo dạng câu & theo ngày, áp dụng quy tắc chốt `Đã vững` vào ngày 14.
- **Thư viện (`/library`) & Tiến độ (`/progress`)**: Tìm kiếm không phân biệt dấu tiếng Việt, lọc đa chiều, liên kết chéo Nhóm ↔ Collocation, chuỗi ngày học và biểu đồ SVG dự báo thẻ đến hạn 7 ngày tới.
- **Cài đặt (`/settings`) & Phát âm**: Dời ngày bắt đầu, giọng đọc `en-US` (`speechSynthesis`), sáng/tối/hệ thống, xuất/nhập/xoá bản sao JSON (`toeic14:v1` kiểm chứng bằng `zod`), và **Chế độ thử** giả lập ngày.

---

## 2. Chạy cục bộ

Yêu cầu **Node.js ≥ 20.9**.

```bash
npm install
npm run build:data
npm run validate:data
npm run dev
```

Mở `http://localhost:3000`.

### Chạy kiểm thử và build tĩnh

```bash
npm test              # Unit test (Vitest)
npm run check:contrast # Kiểm tra tỉ lệ tương phản WCAG AA (Sáng & Tối)
npm run lint          # ESLint
npm run build         # Xuất web tĩnh vào thư mục out/
```

Phục vụ thư mục tĩnh `out/` để kiểm tra thực tế:

```bash
npx serve out
```

---

## 3. Bổ sung các mục thiếu (#1–11 và #61–75) mà không mất nội dung đã soạn

Toàn bộ dữ liệu Excel gốc nằm tách biệt với nội dung câu ví dụ và truyện ngắn:

- `data/source/synonyms.xlsx` — nguồn gốc nhóm từ đồng nghĩa (hiện có `#12`–`#182`, thiếu `#1`–`#11`).
- `data/source/collocation.xlsx` — nguồn gốc collocation (hiện có `#1`–`#60` và `#76`–`#120`, thiếu `#61`–`#75`).
- `data/overrides.json` — các quy tắc chuẩn hoá tay theo `id` (ví dụ `g19`, `g129`, `g171`, liên kết chéo).
- `data/content/examples.json` — câu ví dụ theo khoá `"g{no}#{termIndex}"`.
- `data/content/collocations.json` — câu cloze và đáp án nhiễu theo khoá `"c{no}"`.
- `data/content/grammar-notes.json` — ghi chú đối chiếu ngữ pháp và sắc thái.
- `data/content/stories/day-01.json` … `day-14.json` — 14 truyện ngắn.

**Các bước bổ sung:**

1. Mở `data/source/synonyms.xlsx` thêm các dòng `#1`–`#11` (giữ nguyên 4 cột: `#`, `Nhóm từ đồng nghĩa`, `Từ loại`, `Nghĩa tiếng Việt`).
2. Mở `data/source/collocation.xlsx` thêm các dòng `#61`–`#75` (giữ nguyên 3 cột: `#`, `Cụm từ (Collocation)`, `Nghĩa tiếng Việt`).
3. (Tuỳ chọn) Bổ sung câu ví dụ mới vào `data/content/examples.json` (khoá `g1#0`, ...) và cloze mới vào `data/content/collocations.json` (khoá `c61`, ...). Giao diện vẫn hiển thị mượt kể cả khi một mục mới chưa có câu ví dụ.
4. Chạy lại pipeline bằng đúng một lệnh:

```bash
npm run build:data
npm run validate:data
```

Pipeline sẽ tự động phát hiện tổng số mục thay đổi (ví dụ 182 nhóm + 120 collocation = 302 mục), in cảnh báo, chia đều lại vào 10 ngày đầu (phần dư rải vào các ngày đầu), tái sinh `src/data/generated/deck.json`, `schedule.json` và `data/normalization-report.md` mà **không ghi đè** bất kỳ tệp nào trong `data/content/` hay `data/overrides.json`.

---

## 4. Triển khai lên host tĩnh

Web xuất hoàn toàn tĩnh vào thư mục `out/`, không cần server Node.js lúc chạy.

### GitHub Pages (subpath, ví dụ `https://user.github.io/synonyms-collocation-toeic/`)

```bash
NEXT_PUBLIC_BASE_PATH=/synonyms-collocation-toeic npm run build
```

Sau đó xuất bản toàn bộ thư mục `out/` lên nhánh `gh-pages` hoặc GitHub Actions Pages.

### Cloudflare Pages / Netlify / Vercel (Static)

- **Build command:** `npm run build:data && npm run build`
- **Publish / Output directory:** `out`
- Không cần đặt `NEXT_PUBLIC_BASE_PATH` khi chạy ở domain gốc.

---

## 5. Các quyết định kỹ thuật tự chủ đã ghi nhận

- **Font tự lưu trữ (`@fontsource/bricolage-grotesque` & `@fontsource/newsreader`)**: Chỉ nạp các trọng số dùng thực tế (`400–700` và `400–600 + 400 italic`) cùng hai subset `latin` và `vietnamese`, bảo đảm build offline 100% và hiển thị chuẩn dấu tiếng Việt (`ệ, ữ, ặ, ở, ỹ`).
- **Tương phản WCAG AA cho cả Sáng & Tối**: Bổ sung biến `--biro-ink` (`#FFFFFF` ở Light, `#0E1424` ở Dark) và `--stamp-ink` (`#FFFFFF` ở Light, `#0E1424` ở Dark) để chữ trên nút màu chủ đạo và nút xác nhận xoá đạt tương phản > 5.4:1 ở cả hai chế độ.
- **An toàn sinh đáp án nhiễu cho từ loại hiếm & nhóm nhỏ**: Sử dụng bảng tương thích từ loại `COMPATIBLE_POS` cho các nhóm đơn độc (`adj/adv` chỉ có `#21`, `v/adj` chỉ có `#67`, `conj` có 2 nhóm, `prep` có 3 nhóm), loại trừ toàn bộ 16 từ trùng chuỗi xuyên nhóm, tôn trọng `subLabel` của `#129`, và lọc nhóm có `≥ 3` từ đã mở cho trò *Tìm từ lạc nhóm*.
- **Xử lý lệch từ loại trong nguồn gốc**: Các mục lệch từ loại phát hiện trong Excel (`#78 strive`, `#88 put down`, `#94 investigation`, `#118 replacement`, `#172 a variety of`) được giữ nguyên từ gốc kèm ghi chú giải thích trong `data/overrides.json` và liệt kê trong `data/normalization-report.md`; riêng `#171 use up` được tách bỏ theo yêu cầu.
- **Tối ưu dung lượng tĩnh**: `src/data/generated/deck.json` được nén gọn (~167 KB, thấp hơn nhiều ngưỡng 300 KB) cho toàn bộ 276 mục + 743 ví dụ + 105 collocation cloze + 21 ghi chú đối chiếu; 14 truyện ngắn được code-split và nạp động theo ngày qua `import()`.
- **Cảnh báo nội dung AI**: Toàn bộ câu ví dụ, câu cloze và truyện ngắn do AI soạn và đánh dấu `aiUnreviewed: true`, có ghi chú rõ trong chi tiết Thư viện.
