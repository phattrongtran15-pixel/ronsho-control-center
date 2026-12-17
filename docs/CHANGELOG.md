# CHANGELOG.md — RON AIOS 1-App 3-Domain Control Center

## v3.0.0 — Wave 4 Full Consolidation: 1-App 3-Domain Operational Readiness (2026-12-17)
- **Pha 1 — Vá lỗi nền, Design Concept SSOT & 5 lỗi Hợp đồng v0.1:**
  - Vá triệt để lỗi mất dấu tiếng Việt UTF-8 tại `SYS-08` (`runtime/ops/automation_control_snapshot.py` + `automationControlRoutes.ts` với `PYTHONUTF8=1`, `PYTHONIOENCODING=utf-8`).
  - Nâng cấp `docs/DESIGN_TOKENS.json` lên `v3.0`, tạo `docs/FEATURE_TEST_CONTRACT.json` (13 ca `RONSHO_FEATURE_TEST_CONTRACT_V1`), `src/config/designContractSpec.ts` và `DesignContractShowcase.tsx` (`settings-panel-design-contract` bọc `DesignGatePanel`) gắn trực tiếp vào `Settings -> Appearance`.
  - Vá 5 lỗi vận hành v0.1: tách mẫu thật vs `MOCK_SIMULATED` ở M16 (`NO_DATA · —` khi 0 mẫu thật, tách Kết nối / Quyền / Kết quả); bỏ nhãn `LIVE` cứng trên System Arsenal (`SC-03B` hỗ trợ `LIVE` / `STALE` kèm mốc đọc tốt cuối / `QUERY_ERROR` + khóa chạy thử); tách 4 nấc quyền nghiệm thu (cấm tự chốt `ACCEPTED`); đồng bộ 1 chuẩn `aios_adapter_contract.json` `v3.0`; xóa toàn bộ tham chiếu cổng sandbox cũ.
- **Pha 2 — Hợp nhất trọn khối AI Workspace thật (3 Tab + Pin linh hoạt, 0% iframe):**
  - Triển khai `SC-03B` (`M21SystemArsenal`) ở Miền 1 và khối 3 Tab ở Miền 2 (`Tab 1 · AI Communication` SSE đa hãng + Hội đồng 3/5 + GP-07 + Pipeline; `Tab 2 · Note` + Soul 5-Tầng + 8 Modes; `Tab 3 · More` 9 thẻ + cơ chế Ghim trực tiếp lên Sidebar lưu bền vững qua reload).
- **Pha 3 — Miền 3 Project & Assets (`MR-01`) + Unified Settings (`MR-02`) + Hồ sơ Truyền thừa:**
  - Bổ sung hộp **Chưa phân loại**, sổ liên kết tài sản & phiên bản, biên lai GP-07, bài học rút ra và mở lại trực tiếp Work/Session xuyên miền; hiển thị thứ tự ưu tiên Settings `Policy > Session > Project > User > Default`.
