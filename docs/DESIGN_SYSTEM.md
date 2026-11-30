# DESIGN_SYSTEM.md — Precision in Motion (v0.1-candidate)

## 1. Creative Direction
- **Concept**: `PRECISION IN MOTION`
- **Aesthetic**: `Swiss High-Contrast × Industrial Editorial × Sovereign Command`
- **Brand Personality**: Điềm tĩnh khi quan sát · Chính xác khi xác minh · Quyết đoán khi đủ điều kiện.

## 2. Logo Geometry (RON AIOS Vector Mark)
- Vòng tròn 2 cung đối xứng có 2 khoảng ngắt sạch tại vị trí 12 giờ và 6 giờ (`strokeWidth: 2.4` trên `viewBox="0 0 36 36"`).
- Điểm tròn trung tâm (`cx=18, cy=18, r=3.2`).
- Tam giác định hướng màu Signal Orange (`#FF790F`) đặt tại vị trí 12 giờ (`points="18,1.5 21.4,7.4 14.6,7.4"`).
- Wordmark phân biệt rõ **RON-SHO CONTROL** (ứng dụng điều hành) và **RON AIOS** (nền tảng lõi).

## 3. Hệ màu kế thừa Forest – Paper – Rust
- **Dark Theme (Obsidian High-Contrast — Mặc định)**:
  - Canvas `#080A09`, Surface `#101211`, Elevated `#1A1C1A`, Hairline Border `#30332E`
  - Primary Text `#F3EEDF` (Ivory Paper), Secondary Text `#A8ACA3`, Muted `#82877D`
  - Signal Orange `#FF790F` (dùng có chủ đích cho điểm nhấn thương hiệu & ưu tiên chú ý)
  - Forest Green `#164E3F`, Soft Mint `#87C9AB`
- **Light Theme (Ivory Paper Swiss Print)**:
  - Canvas `#F3EEDF`, Surface `#FAF7EE`, Elevated `#FFFFFF`, Border `#D4CEBE`
  - Primary Text `#080A09`, Secondary Text `#494E45`, Accent Orange `#D95F02`, Forest `#164E3F`
- **Nguyên tắc trạng thái**: Không bao giờ truyền đạt trạng thái chỉ bằng màu sắc; luôn ghép icon ngữ nghĩa + nhãn văn bản rõ ràng (`StatusIndicator`).

## 4. Typography & Numerical System (Hỗ trợ đầy đủ tiếng Việt)
- **Display / Condensed**: `Barlow Condensed` (600, 700) — Hero Editorial (`36–68px`), Page Title (`28–40px`), KPI (`32–46px`).
- **UI & Body Sans**: `Plus Jakarta Sans` (400, 500, 600, 700) — Body (`14–16px`, line-height `1.5`), Grid/Nav/Inspector (`13–15px`).
- **Technical Monospace**: `JetBrains Mono` (400, 500, 600) — IDs, SHA-256, routes, timestamps (`12–13px`), bắt buộc `font-variant-numeric: tabular-nums`.
- **Sàn cỡ chữ bắt buộc**: Không sử dụng cỡ chữ dưới `12px` cho nội dung kỹ thuật và không dùng `transform: scale()` để thu nhỏ toàn ứng dụng.

## 5. Adaptive Density & Spacing Scale
- Thang khoảng cách cơ sở: `4, 8, 12, 16, 20, 24, 32, 48px`.
- 3 chế độ mật độ:
  - `Compact`: `--space-panel: 12px`, `--space-card: 12px`, `--row-height: 36px` (giảm padding, giữ nguyên sàn chữ đọc được).
  - `Comfortable`: `--space-panel: 20px`, `--space-card: 16px`, `--row-height: 44px`.
  - `Presentation`: `--space-panel: 28px`, `--space-card: 24px`, `--row-height: 52px`.
