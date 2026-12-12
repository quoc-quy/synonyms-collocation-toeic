# Báo cáo chuẩn hóa dữ liệu (Normalization Report)

Sinh tự động bởi `scripts/build-data.ts`. Tổng số nhóm: **171**, tổng số collocation: **105**.

## Các dòng chứa dấu `/`, ngoặc `()` hoặc ghi chú từ `overrides.json`

| ID | # | Chuỗi gốc | Lý do | Cách xử lý |
| --- | --- | --- | --- | --- |
| `g19` | #19 | `wage(s)` | Ngoặc số nhiều tuỳ chọn: "wage(s)" -> biến thể [wage, wages] | wage(s) (biến thể: wage, wages) |
| `g19` | #19 | `pay/ payment` | Tách dấu "/" thành các từ riêng theo overrides.json | pay \| payment |
| `g21` | #21 | `free of cost/ charge` | Tách biến thể dấu "/": "free of cost/ charge" -> [free of cost, free of charge] | free of cost (biến thể: free of cost, free of charge) |
| `g21` | #21 | `without cost/ charge` | Tách biến thể dấu "/": "without cost/ charge" -> [without cost, without charge] | without cost (biến thể: without cost, without charge) |
| `g32` | #32 | `Except (for)` | Giới từ tuỳ chọn trong ngoặc: "Except (for)" -> giữ hiển thị, bỏ ngoặc khi so khớp | except (for) (biến thể: except, except for) |
| `g45` | #45 | `vacant job/ position` | Tách biến thể dấu "/": "vacant job/ position" -> [vacant job, vacant position] | vacant job (biến thể: vacant job, vacant position) |
| `g47` | #47 | `HR/ Human Resources` | Cụm chứa dấu "/" cần đối chiếu overrides: "HR/ Human Resources" -> [HR, Human Resources] | HR (biến thể: HR, Human Resources) |
| `g51` | #51 | `skilled/skillful` | Tách biến thể dấu "/": "skilled/skillful" -> [skilled, skillful] | skilled (biến thể: skilled, skillful) |
| `g56` | #56 | `Rely on/ upon` | Tách biến thể dấu "/": "Rely on/ upon" -> [rely on, rely upon] | rely on (biến thể: rely on, rely upon) |
| `g56` | #56 | `depend on/ upon` | Tách biến thể dấu "/": "depend on/ upon" -> [depend on, depend upon] | depend on (biến thể: depend on, depend upon) |
| `g64` | #64 | `entryway/ entry` | Tách biến thể dấu "/": "entryway/ entry" -> [entryway, entry] | entryway (biến thể: entryway, entry) |
| `g71` | #71 | `put off/over` | Tách biến thể dấu "/": "put off/over" -> [put off, put over] | put off (biến thể: put off, put over) |
| `g77` | #77 | `Become valid/ effective` | Tách biến thể dấu "/": "Become valid/ effective" -> [become valid, become effective] | become valid (biến thể: become valid, become effective) |
| `g78` | #78 | `strive` | Áp dụng ghi chú từ overrides.json | strive — ghi chú: động từ (cố gắng, phấn đấu); các từ còn lại dùng như danh từ |
| `g83` | #83 | `throw away/out` | Tách biến thể dấu "/": "throw away/out" -> [throw away, throw out] | throw away (biến thể: throw away, throw out) |
| `g88` | #88 | `put down` | Áp dụng ghi chú từ overrides.json | put down — ghi chú: trong ngữ cảnh phá dỡ thường gặp 'pull down'; giữ theo tài liệu gốc |
| `g92` | #92 | `dimension (length & width)` | Chú thích trong ngoặc: "dimension (length & width)" -> tách note "length & width" | dimension — ghi chú: length & width |
| `g94` | #94 | `investigation` | Áp dụng ghi chú từ overrides.json | investigation — ghi chú: danh từ (cuộc điều tra); động từ tương ứng là 'investigate' |
| `g100` | #100 | `luncheon (tiệc trưa)` | Chú thích trong ngoặc: "luncheon (tiệc trưa)" -> tách note "tiệc trưa" | luncheon — ghi chú: tiệc trưa |
| `g101` | #101 | `fitting/ fit` | Tách biến thể dấu "/": "fitting/ fit" -> [fitting, fit] | fitting (biến thể: fitting, fit) |
| `g103` | #103 | `stand/step down` | Cụm chứa dấu "/" cần đối chiếu overrides: "stand/step down" -> [stand down, step down] | stand down (biến thể: stand down, step down) |
| `g118` | #118 | `replacement` | Áp dụng ghi chú từ overrides.json | replacement — ghi chú: thường là danh từ dùng bổ nghĩa trước danh từ khác (replacement part) |
| `g129` | #129 | `make available/ public` | Tách biến thể dấu "/": "make available/ public" -> [make available, make public] | make available (biến thể: make available, make public) |
| `g135` | #135 | `give/ lend a hand` | Cụm chứa dấu "/" cần đối chiếu overrides: "give/ lend a hand" -> [give a hand, lend a hand] | give a hand (biến thể: give a hand, lend a hand) |
| `g149` | #149 | `Shortage (of)` | Giới từ tuỳ chọn trong ngoặc: "Shortage (of)" -> giữ hiển thị, bỏ ngoặc khi so khớp | shortage (of) (biến thể: shortage, shortage of) |
| `g149` | #149 | `lack (of)` | Giới từ tuỳ chọn trong ngoặc: "lack (of)" -> giữ hiển thị, bỏ ngoặc khi so khớp | lack (of) (biến thể: lack, lack of) |
| `g166` | #166 | `Clothes/ clothing` | Tách biến thể dấu "/": "Clothes/ clothing" -> [clothes, clothing] | clothes (biến thể: clothes, clothing) |
| `g171` | #171 | `make the most/ best of` | Cụm chứa dấu "/" cần đối chiếu overrides: "make the most/ best of" -> [make the most of, make the best of] | make the most of (biến thể: make the most of, make the best of) |
| `g171` | #171 | `use up` | Bị loại bỏ theo overrides.json | Lưu ý: 'use up' (từ tệp gốc) có nghĩa là 'dùng hết, dùng cạn', không đồng nghĩa với 'tận dụng' nên đã tách khỏi danh sách. |
| `g172` | #172 | `a variety of` | Áp dụng ghi chú từ overrides.json | a variety of — ghi chú: cụm định lượng đứng trước danh từ số nhiều |

## Liên kết chéo đã xác nhận (Collocation ↔ Nhóm đồng nghĩa)

| Collocation | Cụm từ | Nhóm liên quan |
| --- | --- | --- |
| `c1` | implement a change | g63, g85 |
| `c2` | institute a system | g53 |
| `c8` | conveniently located | g170 |
| `c10` | routine maintenance | g106 |
| `c13` | until further notice | g160 |
| `c18` | disposable containers | g83 |
| `c19` | achieve a goal | g98 |
| `c23` | collaborative effort | g78, g111 |
| `c25` | prominently displayed | g50 |
| `c26` | comparable brand | g150 |
| `c27` | equivalent experience | g150 |
| `c28` | impose a fine | g86 |
| `c32` | assume responsibility | g33 |
| `c33` | operate properly | g101 |
| `c35` | primarily due to | g29 |
| `c36` | reach an agreement | g62 |
| `c38` | effective immediately | g36, g77 |
| `c39` | distribute evenly | g117 |
| `c54` | contribute financially | g134 |
| `c55` | file a complaint | g39, g72 |
| `c56` | tentatively scheduled | g167 |
| `c60` | readily available | g129 |
| `c78` | concentrated effort | g78 |
| `c82` | rise substantially | g37 |
| `c84` | absolutely free | g21 |
| `c86` | rate among | g22 |
| `c87` | enhance efficiency | g97, g165 |
| `c89` | conduct a survey | g85 |
| `c90` | widespread popularity | g50 |
| `c92` | periodically monitor | g99 |
| `c94` | adversely influence | g38 |
| `c95` | obtain permission | g65, g182 |
| `c97` | plan accordingly | g141 |
| `c98` | thorough review | g73 |
| `c99` | reliable service | g55 |
| `c102` | rigorous inspection | g94 |
| `c103` | successful candidate | g24 |
| `c107` | generous donation | g134 |
| `c119` | undergo an inspection | g94 |
| `c120` | take a measure | g91 |
