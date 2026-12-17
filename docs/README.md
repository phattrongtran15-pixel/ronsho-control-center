# RON AIOS · 1-App 3-Domain Control Center (v3.0)

**Thương hiệu:** `RON AIOS · MISSION-GOVERNED CAPABILITY OPERATING SYSTEM`
**Trạng thái:** `VERIFIED_READY_FOR_RON_T4_ACCEPTANCE` (Quyền `ACCEPTED` thuộc duy nhất anh Ron)

## 1. Tổng quan Kiến trúc 1-App 3 Miền (`:3000`)
1. **Miền 1 — System Management (`SYS-01..SYS-08` + `SC-03B` System Arsenal):**
   - Giám sát điều hành, vòng đời Work, điều độ 8 góc nhìn, sổ tài sản B09, M16 Self-Health (tách bạch mẫu thật vs `MOCK_SIMULATED`, `NO_DATA` khi 0 mẫu thật, tách 3 trục Kết nối / Quyền / Kết quả), Live Trace SSE, Kiến trúc 10 Core Blocks, Automation Control UTF-8 và System Arsenal (`LIVE` / `STALE` / `QUERY_ERROR`).
2. **Miền 2 — AI Workspace (3 Tab + Ghim linh hoạt lên Sidebar):**
   - **Tab 1 · AI Communication:** Chat SSE đa hãng thật qua `/api/v1/workspace/*` (`1 AI`, `Hội đồng 3`, `Hội đồng 5`, `Đấu trường GP-07`, `Pipeline Chat`), chọn Ngành tự động, Orchestrator Auto (Quota Saver), chuyển Project & Nhánh Git, hủy lệnh `run_id`/`client_run_id`.
   - **Tab 2 · Note:** Kết hợp `M18AiNotes` với Bản sắc & Trí nhớ 5 tầng (Soul/Memory) và 8 Mode & Khung Tư duy từ `:8791`.
   - **Tab 3 · More:** 9 thẻ mở rộng có nút **Ghim (Pin)** đưa thẳng lên Sidebar trái Miền 2, lưu bền vững qua reload.
3. **Miền 3 — Project & Assets (`MR-01`) + Unified Settings (`MR-02`):**
   - Dự án sống + hộp **Chưa phân loại**, liên kết tài sản, phiên bản, biên lai GP-07, bài học rút ra và mở lại trực tiếp Work/Session xuyên miền.
   - 1 lối vào Settings hợp nhất (22 mục, ưu tiên `Policy > Session > Project > User > Default`) tích hợp trang `DesignContractShowcase` v3.0.
