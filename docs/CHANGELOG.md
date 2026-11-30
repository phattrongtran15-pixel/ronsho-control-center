# CHANGELOG.md — RON-SHO System Control Center

## v0.1-candidate (2026-11-28) — Product Redesign & Full Frontend Implementation
- **Trạng thái nghiệm thu**: `PENDING` (chờ Ron kiểm định & nghiệm thu). Không ghi đè baseline `RS-DESIGN-0.4.1`.
- **Thiết kế lại toàn diện**:
  - Chuẩn hóa hệ màu Swiss High-Contrast Obsidian (`#080A09` / `#101211` / `#F3EEDF` / `#FF790F` / `#164E3F` / `#87C9AB`) cùng chế độ Sáng Ivory Paper.
  - Nâng sàn typography tiếng Việt với `Barlow Condensed`, `Plus Jakarta Sans`, `JetBrains Mono` (`tabular-nums`), loại bỏ hoàn toàn cỡ chữ 10–11px khó đọc.
  - Triển khai Application Shell 5 vùng (Command Bar, Grouped Sidebar, Main Workspace + Breadcrumb + Back/Forward, Resizable/Drawer Contextual Inspector, Bottom Status Bar).
  - Triển khai đầy đủ 11 phân khu chuyên biệt (`M01`–`M11`) có cá tính bố cục riêng, liên kết xuyên đối tượng và trung thực nguồn dữ liệu.
  - Xây dựng Data Adapter đọc-chỉ tách biệt `DEMO`, `IMPORTED`, `CONNECTED`, giữ dữ liệu `STALE` khi lỗi refresh, không ép `UNKNOWN` thành `0`, không cộng 50 verifier queue vào tổng 170 Work.
  - Xuất báo cáo thật (`HTML`, `CSV`, `JSON`, `PDF print A4`) và đánh dấu trung thực `NOT_IMPLEMENTED` cho `Excel`, `PowerPoint`, `Word`, `Voice Briefing`.
- **Sai lệch / Giới hạn đã ghi nhận**:
  - Không truy cập được localhost (`8001/5174/8814/8798/8788`) và thư mục Google Drive `RS-DESIGN-0.4.1` từ môi trường Google AI Studio.
  - Toàn bộ nút mutation production bị khóa read-only theo nguyên tắc Fail-Closed.
