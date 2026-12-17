# SPEC.md — RON AIOS 1-App 3-Domain Control Center (v3.0 — Zero-Iframe Native)

## 1. Thương hiệu & Chuẩn Thiết kế Sống (Design System v3.0)
- **Thương hiệu chuẩn:** `RON AIOS · MISSION-GOVERNED CAPABILITY OPERATING SYSTEM`
- **Ngôn ngữ thiết kế:** `PRECISION IN MOTION` — Obsidian Dark (`#08080A` / `#111115` / `#19191F`), Signal Orange (`#F97316` / `#FB923C`), Light Swiss Paper (`#F6F6F2` / `#FFFFFF`), Semantic Tokens (`--status-*`, `--data-*`), phông chữ `Plus Jakarta Sans` & `JetBrains Mono` (`tabular-nums`).
- **Ranh giới kỹ thuật:** `0% iframe`, `100%` biến CSS, mỗi tệp mã nguồn mới/tách mới `<= 300 SLOC` (`POL-SLOC-01`), Responsive chuẩn trên Desktop `1440×900` và Mobile `390×844` (vùng chạm `>= 44px`, `0` tràn ngang).

## 2. Cấu trúc 3 Miền Hợp nhất trên Cổng `:3000`
### 2.1. Miền 1 — System Management
- Giữ trọn 8 phân khu quản trị (`SYS-01`..`SYS-08`) và tích hợp **System Arsenal (`SC-03B` / `SYS-09`)** gọi qua proxy `/api/v1/workspace/capabilities*`.
- **M16 Self-Health (`SYS-05`):** Tách tuyệt đối mẫu probe thật và `MOCK_SIMULATED` (không bao giờ cộng `MOCK_SIMULATED` vào `healthy_count`); khi `real_sample_count === 0` hiển thị `NO_DATA · —`; tách rõ 3 trục `Kết nối (Connectivity)` · `Quyền hạn (Permission)` · `Kết quả (Outcome)`.
- **System Arsenal (`SC-03B`):** Không gắn nhãn `LIVE` cứng; tự chuyển sang `STALE` (kèm mốc đọc tốt cuối) hoặc `QUERY_ERROR` và khóa toàn bộ nút chạy thử công cụ khi mất nguồn `:8791` hoặc bật Kill-Switch `423`; cô lập lỗi `TOOL_EXEC_ERROR` từng thẻ khi Bridge vẫn sống.
- **SYS-08 Automation Control:** Bảo đảm tiếng Việt UTF-8 nguyên vẹn từ `runtime/ops/automation_control_snapshot.py` qua `automationControlRoutes.ts` (`PYTHONUTF8=1`, `PYTHONIOENCODING=utf-8`).

### 2.2. Miền 2 — AI Workspace (3 Tab + Cơ chế Ghim Sidebar)
- **Tab 1 · AI Communication:** Kết nối trực tiếp `/api/v1/workspace/bootstrap`, `/sessions`, `/sessions/{id}/runs` (SSE) và `/runs/{id}/cancel`; hỗ trợ `1 AI`, `Hội đồng 3`, `Hội đồng 5`, `Đấu trường GP-07`, `Pipeline Chat`, Ngành tự động, Orchestrator Auto (Quota Saver) và chuyển đổi Project / Git Branch.
- **Tab 2 · Note:** Hợp nhất `M18AiNotes`, cấu hình Bản sắc & Trí nhớ 5 tầng (`/memory/layers`, `/brain/memory-state`) và 8 Mode & Khung Tư duy (`/brain/overview`).
- **Tab 3 · More:** 9 thẻ mở rộng (`Định tuyến & Model Card 8 Key · L&D`, `Pipeline Chat`, `Spaces`, `Plan`, `Auto 24/7`, `Fleet`, `Plugins`, `Cập nhật App`, `Design Contract`) kèm nút **Ghim (Pin)** đồng bộ tức thì lên Sidebar Miền 2 và lưu bền vững qua `localStorage` + `/api/v1/workspace/ui-preferences`.

### 2.3. Miền 3 — Project & Assets (`MR-01`) & Unified Settings (`MR-02`)
- **Project & Assets (`MR-01`):** Quản lý danh mục dự án sống kèm hộp **Chưa phân loại (Zero-Orphan Inbox)**, sổ tài sản & phiên bản, biên lai kiểm định độc lập GP-07, bài học rút ra và nút mở lại trực tiếp Work / Session sang Miền 2 hoặc Inspector Miền 1.
- **Unified Settings (`MR-02`):** 1 lối vào cài đặt hợp nhất gồm 22 mục chia 5 cụm, hiển thị tường minh thứ tự ưu tiên phạm vi `Policy > Session > Project > User > Default`, tích hợp `DesignContractShowcase` (`settings-panel-design-contract`) bọc `DesignGatePanel` (`settings-panel-design-gate`).

## 3. Trần Thẩm quyền GP-07 & Hợp đồng Nghiệm thu 13 Ca
- **Tách bạch 4 nấc nghiệm thu:** `Executed Receipt` ≠ `DB Readback` ≠ `GP-07 VERIFIED (CODEX_EXEC · họ OPENAI · chỉ đọc)` ≠ `ACCEPTED (Duy nhất Anh Ron T4)`. Tuyệt đối không có luồng tự chốt `ACCEPTED`.
- **13 Ca Hợp đồng Kiểm thử:** Quy định đầy đủ tại `docs/FEATURE_TEST_CONTRACT.json` (`TC-01`..`TC-13`) và kiểm thử tự động trên Temp DB độc lập theo chuẩn `GP-04`.
