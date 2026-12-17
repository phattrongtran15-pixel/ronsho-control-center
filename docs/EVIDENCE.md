# EVIDENCE.md — RON AIOS 1-App 3-Domain Verification Ledger (v3.0)

- **Work ID:** `WRK-01a2834e-0831-704a-84dd-225bf5a1e39d` (tiếp nối Chặng 1 `WRK-01a2801e-db23-7fda-a288-4926422fbf94` · `VRF-4E3F1067C7ED`)
- **Version:** `3.0.0` (`RON AIOS · MISSION-GOVERNED CAPABILITY OPERATING SYSTEM`)
- **Trạng thái Thẩm quyền:** AI Builder dừng ở `DONE` -> Kiểm định độc lập `CODEX_EXEC` (họ `OPENAI`, chế độ chỉ đọc) ghi biên lai `work_verifications` -> Chờ quyết định `ACCEPTED` duy nhất từ anh Ron (T4 Human Sovereign).

## 1. Cổng Kỹ thuật & Ranh giới Cứng (Fail-Closed)
- **Red-Zone Integrity:** `0` thay đổi trên `core/b01..b10`, `0` thay đổi trên `.agents/hooks.json`, giữ nguyên `products/ronsho_workspace/`.
- **TypeScript & Build:** `tsc --noEmit` (`exit 0`), `vite build` (`exit 0`), `egm_a2a_bridge.py engineer-audit --target products/ronsho-control-center/src` (`PASS`).
- **POL-SLOC-01 & Design Gate:** Toàn bộ các tệp tạo mới / tách mới đều `<= 300 SLOC`, `0% iframe`, `100%` CSS variables, `0` tham chiếu cổng sandbox cũ.

## 2. 13 Ca Hợp đồng Kiểm thử (`FEATURE_TEST_CONTRACT.json` · GP-04 Temp DB)
- Báo cáo máy đọc: `runtime/tmp/qa_wave4_full_contract_report.json` (`13/13 PASS` trên Temp DB độc lập, không chạm `AIOS.db` thật khi test):
  - `TC-01` Nguồn mô phỏng (`MOCK_SIMULATED` tách riêng, `healthy_count = 0`, `NO_DATA · —`)
  - `TC-02` Mất nguồn Arsenal (`STALE` kèm mốc đọc tốt cuối / `QUERY_ERROR` + khóa nút chạy thử)
  - `TC-03` Bridge còn công cụ lỗi (cô lập `TOOL_EXEC_ERROR` tại thẻ công cụ)
  - `TC-04` Không AI (`NO_AI_AVAILABLE` trung thực)
  - `TC-05` Cô lập lỗi (`ErrorBoundary` từng miền)
  - `TC-06` Khóa ghi (`HTTP 423` Kill-Switch & `READ_ONLY_FALLBACK`)
  - `TC-07` Giao lại (Cancel `run_id`/`client_run_id` & Retry)
  - `TC-08` Hàng đợi (tách Verifier Queue, Deferred Queue, DLQ)
  - `TC-09` Đổi phiên (chuyển phiên/nhánh không rò lịch sử, mở lại từ Miền 3 sang Miền 2)
  - `TC-10` Thêm và gỡ module (Pin/Unpin từ `More` lên Sidebar Miền 2, bền vững sau reload)
  - `TC-11` Settings và phục hồi (`Policy > Session > Project > User > Default` trên đủ 22 mục)
  - `TC-12` Quyền nghiệm thu (`Executed` ≠ `Readback` ≠ `GP-07 VERIFIED` ≠ `Ron ACCEPTED`)
  - `TC-13` Dấu vết xuyên miền (`WRK-*` ↔ `session_id` ↔ `VRF-*`)

## 3. Smoke HTTP 5 Đầu mối & Playwright E2E Thật (`1440x900` & `390x844`)
- Báo cáo E2E: `runtime/tmp/qa_wave4_full_playwright_report.json`.
- Xác nhận Desktop (`1440x900`) và Mobile (`390x844`): đủ 3 Miền, `SYS-08` tiếng Việt có dấu chuẩn, `M16` tách mẫu thật/mô phỏng, `SC-03B` System Arsenal, Miền 2 đủ 3 Tab + Ghim từ `More` lên Sidebar bền vững sau `reload()`, Miền 3 Project & Assets + Hộp Chưa phân loại + biên lai GP-07, Settings `appearance` hiển thị `settings-panel-design-contract` + `settings-panel-design-gate` cùng `git`, `tailscale` QR, `ollama`, `0` console error, `0` page error, `0` tràn ngang.
