# SPEC.md — RON-SHO System Control Center (v0.1-candidate)

## 1. Kiến trúc 4 Tầng kế thừa
- **T4 — Human Sovereignty**: Ron — ra quyết định tối cao (OW11), mở cổng Q0, nghiệm thu E5.
- **T3 — Application & Workflow**: 11 Workspace Control Center, 24 Operational Workflows (`OW01`–`OW24`), 350 Skill Cards vật lý.
- **T2 — Core Engine**: 10 Core Blocks (`B01`–`B10`) và Governance `Z0`–`Z8`.
- **T1 — Physical Truth**: `B07 Backplane`, `AIOS.db` (`66,760,704 bytes`, WAL tồn tại, metadata only), Vault & Evidence.

## 2. Application Shell 5 Vùng
1. **Zone A — Global Command Bar** (`56px` height): Logo hình học RON AIOS, Command Palette (`Ctrl+K`), Data Mode/Source switcher, Safety posture (`READ-ONLY · KS:OFF`), Refresh Snapshot, Density selector (`Compact` / `Comfortable` / `Presentation`), Theme switcher (`Dark Obsidian` / `Light Ivory Paper`), Focus Mode, Inspector toggle.
2. **Zone B — Intelligent Navigation**: Phân cụm theo 5 nhóm điều hành, hỗ trợ ghim nhanh (Favorites), thu gọn (`56px` / `228–244px`) và Drawer trên Mobile/Tablet.
3. **Zone C — Main Workspace**: Breadcrumb + lịch sử `Back/Forward` xuyên module, Banner `STALE` khi lỗi refresh, nội dung riêng biệt cho từng module.
4. **Zone D — Contextual Inspector**: Đóng mở linh hoạt, đổi chiều rộng (`304px` / `360px` / `440px`) ở `>=1536px` và Drawer overlay ở `<1536px`. Hiển thị đầy đủ: Summary, Expected vs Actual, Status, Owner, Authority, Blocker, Dependency, Evidence, History, Next Action và Cross-Module Links.
5. **Zone E — Bottom Status Bar** (`32px` height): Mode, Snapshot time, Git HEAD, Baseline, Version, Freshness/Error state.

## 3. Đặc tả 11 Phân khu (M01–M11)
- `M01 Executive Command Overview`: Masthead Swiss High-Contrast, Mother Flow 12 chặng, One Next Action (`Q0`), 4 KPI trọng yếu, Work State Matrix (không vẽ heatmap thời gian giả), lưới toàn vẹn 10 Core Blocks, Decision Inbox, AI Sessions và Safety Posture.
- `M02 Sovereign Decision Center`: Hộp thư ưu tiên dạng Decision Cards + Dossier đối chiếu Expected/Actual, phân tích phương án & rủi ro (ghi `UNKNOWN` nếu nguồn thiếu), cổng khóa quyền T4.
- `M03 Mission & Work Control`: 4 chế độ (Register với tùy chọn cột/lọc/sắp xếp/saved views, Kanban theo trạng thái nguồn, Dependency SVG DAG, Checkpoint & Handoff).
- `M04 AI Fleet & Session Control`: Fleet Console 9 phiên, Context Meter tôn trọng `UNKNOWN`, Work Binding và bảng Handoff Appendix C (`hop <= 3`, `system_epoch`).
- `M05 Safety, File Lock & Conflict`: Trạng thái 0 lock kèm cảnh báo kiểm toán không suy diễn FCFS hoạt động, bảng 6 chính sách B03, Lock Registry không lộ token bí mật và không force-release.
- `M06 Runtime Operations Center`: Tách bạch HTTP 200 vs Semantic `DEGRADED`, bảng Dual Probe 10 cổng, độ lệch `37` canonical vs `13` MCP tools, Incident & Gap Register (`GAP01`–`GAP08`), từ chối vẽ biểu đồ trend giả.
- `M07 Independent Verification (GP-07)`: Tách bạch `DONE (54)` ≠ `VERIFIED (2)` ≠ `ACCEPTED (93)` + `50` Verifier Queue; kiểm tra khác họ Builder vs Verifier (`B01.same_family`).
- `M08 Living Architecture`: 4 chế độ (Architecture Map C4 có zoom/search, Dependency Graph, Physical Inventory 94 file Python + 9 Zone Contracts, 6 AI Homes & 18 Static Routes).
- `M09 Asset, Capability & Evidence`: 8 tài sản Hub 5174, 350 Skill Cards vs 351 Master, phân biệt 3 loại SHA-256 (HTTP Response vs Physical File vs Full Reference Seal `UNKNOWN`), so sánh đối chiếu 2 tài sản.
- `M10 Knowledge & Operator Workspace`: Đọc Hiến chương/SOP/Playbook có cấu trúc, bảng 24 Operational Workflows theo 6 chu kỳ + lọc First Slice 8 OW, chỉ mục 11 tài liệu Freeze Handover.
- `M11 Report & Multimedia Studio`: 7 chế độ báo cáo, 5 bố cục trình bày (Desktop, Mobile 390px, Slide 16:9, Print A4, Fullscreen), xuất thật `HTML / CSV / JSON / PDF (print)` và ghi trung thực `NOT_IMPLEMENTED` cho `Excel / PowerPoint / Word / Voice`.
