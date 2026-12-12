# Kế hoạch Thiết kế Giao diện — TOEIC 14

> Tài liệu chuẩn hóa ngôn ngữ thị giác, bảng màu, hệ chữ, bố cục và chuyển động cho ứng dụng học từ vựng **TOEIC 14** trước khi xây dựng thành phần giao diện.

---

## 1. Cá tính thị giác & Điểm nhấn duy nhất

**Chủ đề:** Sổ tay học từ vựng công sở gọn gàng, kỷ luật, có cảm giác mực bút bi trên giấy học thuật sạch sẽ — không phải mẫu SaaS tiếp thị.

**Điểm nhấn duy nhất (`=` và `+`):**
- File nguồn gốc dùng dấu `=` nối các từ đồng nghĩa. Giao diện biến ký hiệu này thành cấu trúc thị giác:
  - **Thẻ nhóm đồng nghĩa:** Từ chính (anchor) đặt cỡ lớn ở trên cùng; từng từ đồng nghĩa hiện bên dưới, mỗi hàng mở đầu bằng dấu `=` cỡ lớn màu mực bút bi (`--biro`).
  - **Thẻ collocation:** Mang dấu `+` màu `--biro` gắn kết cụm từ cố định.
  - **Logo:** Hình vuông bo nhẹ (`6px`) màu `--biro` chứa hai thanh ngang song song tạo thành dấu `=`.
- Mọi yếu tố khác giữ yên tĩnh, tiết chế, ưu tiên độ rõ chữ và tốc độ tương tác trong phiên học 45–60 phút.

---

## 2. Token màu (đã kiểm chứng tương phản WCAG AA ≥ 4.5:1)

| Token CSS | Light Mode | Dark Mode | Vai trò | Tương phản đã kiểm chứng |
| --- | --- | --- | --- | --- |
| `--paper` | `#F2F4F9` | `#0E1424` | Nền trang tổng thể | — |
| `--sheet` | `#FFFFFF` | `#171F37` | Mặt phẳng học (thẻ, câu hỏi, bài đọc) | — |
| `--ink` | `#151B33` | `#E9ECF8` | Chữ chính | 15.43 / 16.98 (Light); 15.57 / 13.84 (Dark) |
| `--ink-2` | `#4B5472` | `#A5AECB` | Chữ phụ, chú thích, gợi ý | 6.79 / 7.47 (Light); 8.32 / 7.39 (Dark) |
| `--rule` | `#D9DDEA` | `#2A3556` | Đường kẻ mang thông tin cấu trúc | — |
| `--biro` | `#2A3DD1` | `#8C9BFF` | Mực bút bi: nút chính, dấu `=`, `+`, vòng focus | 7.10 / 7.82 (Light); 7.21 / 6.41 (Dark) |
| `--biro-ink` | `#FFFFFF` | `#0E1424` | Chữ trên nền nút `--biro` | **7.82 (Light); 7.21 (Dark)** |
| `--marker` | `#FFE14D` | `#FFE14D` | Bút dạ quang: từ mục tiêu trong truyện, lựa chọn | — |
| `--marker-ink` | `#151B33` | `#151B33` | Chữ trên nền `--marker` (luôn mực đậm) | **13.04 (cả Light & Dark)** |
| `--stamp` | `#C62F2A` | `#FF7A72` | Sai, quá hạn, cảnh báo, con dấu lỗi | 4.97 / 5.47 (Light); 7.24 / 6.43 (Dark) |
| `--approved` | `#17795A` | `#4FD1A1` | Đúng, đã vững, hoàn thành ngày | 4.87 / 5.36 (Light); 9.59 / 8.52 (Dark) |

> **Quy tắc bắt buộc:** Chuyển đổi Light/Dark hỗ trợ cả `prefers-color-scheme` và công tắc thủ công (`system` / `light` / `dark`) qua thuộc tính `data-theme` trên `<html>`. Nút nền `--biro` luôn dùng `--biro-ink` để bảo toàn chuẩn AA ở Dark mode.

---

## 3. Hệ chữ (hỗ trợ đầy đủ subset `vietnamese`)

- **Bricolage Grotesque** (`--font-sans`): tiêu đề, toàn bộ giao diện, và từ chính (anchor) ở trọng số `700`, cỡ `40–56px` (lên tới `64px` trên desktop), `letter-spacing: -0.02em`. Trọng số nạp: `400, 500, 600, 700`.
- **Newsreader** (`--font-serif`): văn bản đọc gồm câu ví dụ, câu cloze và truyện ngắn, cỡ `18–20px`, `line-height: 1.6`, chiều dài dòng tối đa `68ch`. Trọng số nạp: `400, 500, 600` (kèm italic khi cần trích dẫn).
- **Thang chữ (px):** `12 / 14 / 16 / 18 / 22 / 28 / 40 / 56`.
- **Số liệu:** Mọi bộ đếm, tỉ lệ phần trăm, ngày học, thời gian dùng `font-variant-numeric: tabular-nums`.
- **Dự phòng build offline:** Dùng `next/font/google` (subset `latin`, `vietnamese`); nếu môi trường build không kết nối được Google Fonts thì chuyển sang `@fontsource/bricolage-grotesque` và `@fontsource/newsreader`.
- **Kiểm tra dấu tiếng Việt:** Bắt buộc kiểm tra hiển thị trực quan chuỗi `ệ, ữ, ặ, ở, ỹ, ư, ơ` bằng cả hai font.

---

## 4. Bố cục & Hệ thống khoảng trắng

- **Căn trái toàn bộ** nội dung chính.
- **Desktop (`≥ 768px`):**
  - Thanh điều hướng dọc cố định bên trái: rộng `72px` (chỉ biểu tượng + tooltip/label ngắn), mở rộng thành `232px` từ `1280px`.
  - Vùng nội dung chính tối đa `960px`.
  - Mặt phẳng học (`sheet`) trong phiên Học / Ôn / Chơi / Truyện / Kiểm tra tối đa `720px`.
- **Mobile (`360px`–`767px`):**
  - Lề ngang `16px`, tuyệt đối không cuộn ngang.
  - Thanh tab cố định dưới cùng gồm đúng **5 mục**: `Hôm nay`, `Học`, `Ôn`, `Chơi`, `Thêm` (mở ngăn kéo chứa `Truyện`, `Kiểm tra`, `Thư viện`, `Tiến độ`, `Cài đặt`).
- **Phân cấp bề mặt:**
  - Dùng mặt phẳng `sheet` trên nền `paper` cho vùng học chính; không bọc mọi khối nhỏ thành thẻ bo góc giống nhau.
  - Bo góc có chủ đích: `6px` cho nút/input/điều khiển, `16px` riêng cho mặt phẳng học (`sheet`), `9999px` (viên thuốc) cho nhãn trạng thái và từ loại.
  - Đường kẻ (`--rule`) chỉ dùng khi truyền tải cấu trúc: hàng bảng, phân tách hai khối con `subLabel` của nhóm `#129`, viền mặt phẳng tinh gọn.
  - **Không đổ bóng** trừ lớp nổi (popover từ vựng trong truyện, hộp thoại xác nhận nhập/xoá).

---

## 5. Trạng thái mục (phân biệt bằng cả sắc độ lẫn hình dạng/biểu tượng)

Dùng nhất quán cho **Bản đồ 276 mục** và nhãn trong Thư viện:

| Trạng thái | Điều kiện SRS | Màu nền / viền | Hình dạng / ký hiệu phụ |
| --- | --- | --- | --- |
| **Chưa học** | Chưa có bản ghi | Trong suốt, viền `--rule` | Ô rỗng |
| **Đang học** | `step === 0` (hoặc `weak`) | Nền nhạt từ `--stamp` / `--biro` | Dấu chấm giữa (hoặc chấm đỏ khi yếu) |
| **Đang nhớ** | `step === 1` | Nền trung bình `--biro` (35%) | Gạch chéo / nửa đầy |
| **Chắc** | `step >= 2` và `!mastered` | Nền đậm `--biro` | Ô đặc |
| **Đã vững** | `mastered === true` | Nền `--approved` | Dấu kiểm nhỏ (✓) |

Mỗi ô trong Bản đồ 276 mục đều có thuộc tính `title` và nhãn `aria-label` nêu rõ số thứ tự, từ chính/cụm từ và trạng thái; phía trên bản đồ luôn có hàng chú giải đầy đủ.

---

## 6. Chuyển động & Khả năng truy cập

- **Chuyển động tối giản & có chủ đích:**
  - Mở từng từ đồng nghĩa trong `GroupCard`: `150ms ease-out` (opacity + nhẹ chiều cao).
  - Phản hồi đúng/sai: chuyển màu viền/nhãn trong `150ms`.
  - **Khoảnh khắc đặc biệt duy nhất:** Khi hoàn thành lô học ngày `N`, con dấu `NGÀY N` (viền đôi màu `--approved` hoặc `--biro`) đóng xuống nghiêng `-6°` trong `480ms` rồi đứng yên.
  - **Tôn trọng `prefers-reduced-motion: reduce`:** tắt hoạt ảnh mở thẻ và hiển thị con dấu ở trạng thái tĩnh.
- **Truy cập (Accessibility):**
  - Vòng focus `2px solid var(--biro)` với `outline-offset: 2px`.
  - Mọi mục tiêu chạm ≥ `44px × 44px` trên di động.
  - Phím tắt trong Ôn tập & Kiểm tra: `1`–`4` chọn đáp án, `Enter` xác nhận, `Space` tiếp tục.
  - Vùng `aria-live="polite"` thông báo kết quả đúng/sai; mọi nút chỉ có biểu tượng đều có `aria-label`.

---

## 7. Đối chiếu danh sách "Tránh" (Anti-AI-Slop Checklist)

- [x] **Không** dùng nền kem + serif tương phản cao + đất nung, hay nền đen + nhấn xanh chanh/cam đỏ → Dùng bảng màu giấy-mực bút bi (`#F2F4F9` / `#2A3DD1`).
- [x] **Không** bọc mọi thứ thành thẻ bo góc đồng loạt, bóng xám nhạt, hay gradient nền trang trí → Chỉ `sheet` là mặt phẳng học `16px`, phẳng, không bóng trừ popover/modal.
- [x] **Không** dùng nhãn CHỮ HOA giãn chữ (eyebrow) trên tiêu đề, dấu chấm giữa `·` nối chuỗi thông tin, nhãn dạng `TỪ — mảnh`, mũi tên `→` sau nút, hay font monospace cho nhãn nhỏ.
- [x] **Không** đánh số `01 / 02 / 03` cho mục không phải chuỗi thật (chỉ đánh số cho dải **14 ngày**).
- [x] **Không** in nghiêng hoặc đổi màu một từ giữa tiêu đề; **không** dùng emoji thay biểu tượng → Dùng `lucide-react` đồng nhất `strokeWidth={1.75}`.
- [x] **Không** hiệu ứng trượt-lên khi vào trang, nâng thẻ khi hover, hay pháo giấy (confetti).
- [x] **Ngôn ngữ giao diện tiếng Việt:** Chữ thường ở đầu câu tự nhiên, câu chủ động, thuật ngữ nhất quán (*thẻ, nhóm, collocation, đến hạn, ôn tập, học mới, củng cố, kiểm tra*), nút nói đúng hành động (`Bắt đầu ôn 56 thẻ`, `Kiểm tra đáp án`, `Học tiếp`, `Lưu bản sao dữ liệu`).
