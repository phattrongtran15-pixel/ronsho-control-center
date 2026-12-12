# DESIGN_SYSTEM.md — Precision in Motion (v3.0 — Unified Native System)

## 1. Creative Direction & Ngôn ngữ Thiết kế
- **Concept:** `PRECISION IN MOTION`
- **Aesthetic:** `Swiss High-Contrast × Industrial Editorial × Sovereign Command`
- **Tính cách giao diện:** Điềm tĩnh khi quan sát · Chính xác khi xác minh · Quyết đoán khi đủ điều kiện.
- **Nguyên tắc thống nhất 100%:** Toàn bộ 11 trang (0% iframe) dùng chung 1 bộ biến CSS (`--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--border-hairline`, `--text-primary`, `--accent-primary`, `--accent-kicker`), hỗ trợ đồng bộ 2 chế độ **Dark / Light** và **9 bảng màu**.

## 2. Hệ màu Chuẩn & Tương phản WCAG AA (>= 4.5:1)
- **Dark Theme (Obsidian High-Contrast — Mặc định):**
  - Canvas `#08080A`, Surface `#111115`, Elevated `#19191F`, Hairline Border `#26262E`, Strong Border `#3E3E4A`.
  - Primary Text `#FAFAF8`, Secondary `#D0D0C8`, Muted `#9A9A92`.
  - Brand Orange Token (`--accent-primary`): `#F97316` · Kicker (`--accent-kicker`): `#FB923C` · Ink (`--accent-primary-ink`): `#08080A`.
- **Light Theme (Swiss Editorial Paper):**
  - Canvas `#F6F6F2`, Surface `#FFFFFF`, Elevated `#ECECE6`, Hairline Border `#D4D4CE`, Strong Border `#A6A69E`.
  - Primary Text `#111114`, Secondary `#3F3F46`, Muted `#63636D`.
  - Brand Orange Token (`--accent-primary`): `#C2410C` · Kicker (`--accent-kicker`): `#9A3412` · Ink (`--accent-primary-ink`): `#FFFFFF` (độ tương phản trên `#F6F6F2` đạt `~5.1:1` và trên `#FFFFFF` đạt `~5.5:1`, vượt chuẩn WCAG AA `4.5:1`).
- **Biểu đồ & Tooltip:** Toàn bộ Tooltip và Label trên biểu đồ Recharts bắt buộc dùng biến CSS (`var(--bg-surface)`, `var(--border-strong)`, `var(--text-primary)`, `var(--text-secondary)`) — cấm gắn mã màu nền/chữ cứng.
- **Icon SVG:** Mọi icon vector sử dụng `fill="none"` + `stroke="currentColor"` (hoặc `fill="currentColor"` cho icon đặc) để tự thích ứng theo Dark/Light và 9 bảng màu.
- **Màu ngữ nghĩa (Semantic Tokens):** `--status-ok` (`#34D399` Dark / `#059669` Light), `--status-warn` (`#FBBF24` / `#D97706`), `--status-danger` (`#F87171` / `#DC2626`), `--status-unknown` (`#9A9A92` / `#52525B`).

## 3. Typography & Numerical System
- **UI & Display Sans:** `"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif` (400, 500, 600, 700) — có sẵn system-font fallback chống nhấp nháy FOUT và hỗ trợ trọn vẹn tiếng Việt.
- **Technical Monospace:** `"JetBrains Mono", ui-monospace, "Cascadia Code", Consolas, monospace` (400, 500, 600) — dùng class `.font-tabular` (`font-variant-numeric: tabular-nums;`) cho toàn bộ số KPI, mã Work ID, SHA-256, thời gian và độ trễ.

## 4. Thang Breakpoint Responsive & Quy chuẩn Mobile
- **Breakpoints chuẩn Tailwind:**
  - `sm`: `640px` (Mobile ngang / Phablet)
  - `md`: `768px` (Tablet / Cửa sổ chia cột)
  - `lg`: `1024px` (Desktop chuẩn — kích hoạt khóa chiều cao lưới 1 hàng `96px` KPI và `288px` Radar)
  - `xl`: `1280px` (Desktop rộng)
  - `2xl`: `1536px` (Màn hình siêu rộng — gắn cố định Right Inspector Panel)
- **Quy chuẩn không cắt/đè nội dung:**
  - Dưới `1024px` (`< lg`): dải KPI (Band 3) và dải Biểu đồ (Band 4) tự động giãn chiều cao (`height: auto`), tuyệt đối không ép chiều cao cố định 1 hàng.
  - Bảng rộng & Biểu đồ Gantt bắt buộc bọc trong khung cuộn ngang (`overflow-auto`) với cột tên đầu việc khóa cứng bên trái có lớp xếp chồng rõ ràng (`sticky left-0 z-10`, tiêu đề `z-30`).
  - Bộ lọc phức tạp trên điện thoại (`< 768px`) gập gọn vào nút **Bộ lọc ▾**; dải lọc ngang (10 AI) cuộn ngang mượt 1 dòng (`snap-rail`).

## 5. Mật độ, Vùng chạm Cảm ứng & Khả năng Tiếp cận (Accessibility)
- **3 chế độ mật độ trên Desktop (`--row-height`):**
  - `Compact`: `--space-panel: 14px`, `--space-card: 12px`, `--row-height: 36px`.
  - `Comfortable` (Mặc định): `--space-panel: 24px`, `--space-card: 18px`, `--row-height: 44px`.
  - `Presentation`: `--space-panel: 30px`, `--space-card: 24px`, `--row-height: 52px`.
- **Tách biệt Sàn vùng chạm cảm ứng (`--min-touch-height: 44px`):** Tách riêng biến `--min-touch-height` khỏi `--row-height` để không làm lệch lưới mật độ; trên thiết bị cảm ứng (`pointer: coarse`) hoặc màn hình điện thoại (`max-width: 767px`), mọi nút/ô nhập liệu tự áp `min-height: var(--min-touch-height)` (`44px`) đạt chuẩn WCAG 2.2.
- **Focus bàn phím (`:focus-visible`):** Dùng `outline: 2px solid var(--accent-primary)` với `outline-offset: 2px` (không cộng thêm border phụ gây giật layout).
- **Trạng thái & ARIA:** Không truyền đạt trạng thái chỉ bằng màu sắc (luôn đi kèm icon + nhãn chữ); các vùng thông báo động sử dụng đầy đủ `role="status"`, `aria-live="polite"` và `aria-atomic="true"`.
