# SPEC.md — RON-SHO System Control Center (v3.0 — Zero-Iframe Native)

## 1. Kiến trúc 4 Tầng Kế thừa & Chủ quyền
- **T4 — Human Sovereignty (Chủ quyền Con người):** Thuyền trưởng Ron nắm quyền quyết định tối cao: phê duyệt ưu tiên P0, nghiệm thu cuối (`ACCEPT` / `SHIP`), bật/tắt nút **AN TOÀN (Kill-Switch HTTP 423)** toàn cục tại CommandBar, và giải phóng khóa file khẩn cấp (có hộp thoại xác nhận + vết kiểm toán).
- **T3 — Application & Workflow:** Ứng dụng **RONSHO-CENTER (:3000)** thuần **React + Tailwind (0% iframe)** gồm **11 trang** chia theo **3 miền** (`System`: 7 trang · `AI`: 1 trang · `Project`: 3 trang), kết nối trực tiếp API JSON & luồng SSE của **RON-SHO MCP Bridge (:8001)**.
- **T2 — Core Engine:** 10 khối lõi (`B01`–`B10`) theo cấu trúc Gen-2 (`3 CORE · 2 SUPERVISOR · 4 FUNCTIONAL · +1 INDEPENDENT B07`), cổng kiểm soát Fail-Closed 6 bước và tách bạch quyền `Builder != Verifier` (GP-07).
- **T1 — Physical Truth:** `B07 Backplane`, `AIOS.db` (SQLite WAL — nguồn chân lý duy nhất), Master Asset Registry (`SHA-256`) và hệ thống lưu vết thực thi SSE.

## 2. Application Shell 5 Vùng Thống nhất
1. **Zone A — Global Command Bar (`48px`):** Điều hướng `Back/Forward`, Breadcrumb theo miền, trạng thái kết nối `LIVE (AIOS.db)`, nút **AN TOÀN: MỞ / ĐÓNG BĂNG (423)** duy nhất toàn ứng dụng (`GET /health/kill-switch` thuần chỉ đọc trạng thái; `POST /health/kill-switch` đổi trạng thái có xác nhận), nút mở trợ lý và nút đóng/mở Inspector.
2. **Zone B — Sidebar Navigation & Mobile Bottom Nav:**
   - Desktop: Phân tách 3 miền (`SYS`, `AI`, `PRJ`), hiển thị đủ **7 trang Control System** (`SYS-01` → `SYS-07`), đồng bộ bộ đếm việc trực tiếp từ nguồn dữ liệu chung.
   - Mobile (`< 768px`): Thanh đáy 5 mục (**Tổng quan · Công việc · AI Chat · Dự án · Thêm**) với ngăn kéo **Thêm** liệt kê đủ 5 trang System còn lại (`SYS-03` → `SYS-07`).
3. **Zone C — Main Workspace:**
   - Hệ thống lưới dọc 3-Band (`SystemThreeBandPage`) với Headline khóa cứng (`sticky`) dưới CommandBar; tự động giãn chiều cao trên Mobile/Tablet (`< 1024px`) để không bao giờ bị đẩy hoặc cắt nội dung KPI/Biểu đồ.
   - Chế độ Deep Focus (`Alt+Z`) mở rộng toàn màn hình.
4. **Zone D — Contextual Right Inspector Panel:** Dùng chung toàn hệ thống (click bất kỳ thẻ Work, dòng Trace, phiên AI hay khóa File nào đều mở thẳng Inspector chuẩn của `:3000`, không mở Drawer rời).
5. **Zone E — Bottom Status Bar:** Trạng thái kết nối, thời điểm Snapshot, Git HEAD, Baseline và độ tươi dữ liệu.

## 3. Đặc tả 11 Trang Chuẩn (3 Miền · 0% Iframe)

### Miền 1 — Control System (7 trang báo cáo & điều hành)
- **`SYS-01` — Tổng quan Điều hành (`M01ExecutiveOverview`):**
  - 4 KPI tổng (Dịch vụ Online, Điểm nóng P0, Sức khỏe 5 trụ, Đội AI & Công việc).
  - Biểu đồ tín hiệu hệ thống 3 giây + Tóm tắt Vòng đời Công việc 6 chặng chính.
  - Hàng đợi điểm nóng P0 cần xử lý ngay + Nhịp đập 6 Phân khu Điều hành.
- **`SYS-02` — Tổng quan Công việc (`M03WorkControl`):**
  - 6 KPI cân đối (2×3 trên điện thoại, 6×1 trên máy tính): Đang thực thi, Chờ phê duyệt, Chờ kiểm định, Tạm dừng / Nghẽn, Quá hạn / Chưa giao, Đã hoàn thành.
  - Biểu đồ BI phân tích vòng đời, hàng đợi phê duyệt ưu tiên P0, Sổ Kiểm định Độc lập GP-07, xuất báo cáo và nút nhảy thẳng sang `SYS-03`.
- **`SYS-03` — Điều độ Công việc (`M03WorkDispatch` + `WorkMultiViews`):**
  - Bảng điều độ **8 trạm Supply** dùng mã trạng thái chuẩn viết hoa ở tầng dữ liệu (`DEMAND` → `IN_PROCESS` → `BLOCKED` [khóa kéo] → `HOLD` → `DONE` → `VERIFY` [đang kiểm định] → `READY_ACCEPT` [đã đạt `VERIFIED`, chờ Ron duyệt xuất xưởng] → `SHIPPED`), tách biệt hoàn toàn với nhãn hiển thị UI tiếng Việt (`Chờ Accept`, `Đã xuất xưởng`). Hỗ trợ WIP Limit chỉnh trực tiếp, kéo thả có khóa an toàn, chọn dải `Shift+Click`, thao tác hàng loạt, nút quay nhanh **← Tổng quan (`SYS-02`)** và đồng bộ `LIVE 15s` Zero-Reload.
  - **8 góc nhìn đa chiều:** Kanban · Tracker · Gantt (cuộn ngang chuẩn, khóa cột tên việc bên trái `sticky left-0 z-10`) · Issue · To-do Checklist · Timeline Mốc · Ma trận RACI · KPI Hiệu suất.
  - Thanh bộ lọc tự gập gọn vào nút **Bộ lọc ▾** trên điện thoại; tự lọc bỏ chuỗi rác `NONE`/`NULL` ở trường Blocker.
- **`SYS-04` — Quản trị Tài sản (`M09AssetControl`):**
  - Kiểm soát 6 nhóm tài sản vận hành (Runtime, Dịch vụ, Daemon, Worker, Kỹ năng, Quy trình), đối soát Master Asset Registry (SHA-256) và danh mục Skills SSOT.
  - Tách bạch rõ cảnh báo toàn vẹn mã nguồn tại `SYS-04` và cảnh báo hạ tầng tại `SYS-05`.
- **`SYS-05` — Giám sát Hệ thống (`M16SelfHealthContract` + `RadarSessionsLocksPanel` + `RadarBridgeTelemetry`):**
  - Radar 5 trụ sức khỏe + nút **Kiểm định 5-Trụ** và **Quét cổng**.
  - 4 tab chi tiết: 5-Trụ Probes · **Phiên AI & Khóa File FCFS** (có nút Giải phóng khóa `POST /health/file-lock/release` kèm xác nhận) · A2A & Sự cố (Retry DLQ) · **Hạ tầng 4-Hop · 3 đèn Gatus · OEE 24h · Hộp đen GIF & Wire Log**.
- **`SYS-06` — Nhật ký Thực thi (`M14NativeLiveTrace`):**
  - Nối thẳng `GET /traces/recent` và `EventSource /traces/stream` (LIVE SSE) có bọc cơ chế giãn nhịp kết nối lại (`exponential backoff 2s → 4s → 8s → 30s`) và tự tạm dừng khi nhận `HTTP 423 Locked` (Kill-Switch).
  - Thanh lọc 10 nền tảng AI (cuộn ngang 1 dòng trên điện thoại), 3 phân khu (mặc định mở phân khu 3 Vận hành trên màn hình nhỏ), nút `GATE: OFF/ARMED`, `LESSONS`, `LOCKS`, Tạm dừng/Tiếp tục, xuất CSV, bung 3-Card chi tiết + Mở Inspector + Rollback checkpoint.
- **`SYS-07` — Kiến trúc Hệ thống (`M08LivingArchitecture` + `ArchBootstrapPanel`):**
  - Bản đồ 10 khối lõi (3-2-4+1), Đồ thị phụ thuộc AST/SOP, 12 Contract Baselines, Kiểm kê động SSOT (liên kết trực tiếp sang `SYS-04`).
  - Tab **Góc nhìn AI & Công cụ:** 6 bước khởi động Fail-Closed, trình kiểm thử `GET /control-tower/bootstrap-packet` và 6 API kỹ thuật Bridge `:8001`.

### Miền 2 — AI (`AI-01`)
- **`AI-01` — AI Chat (`M17AiSteward`):** Khung chat AI tinh gọn kết nối trực tiếp Provider & Model hệ thống.

### Miền 3 — Project (`PRJ-01` → `PRJ-03`)
- **`PRJ-01` — Dự án Sống (`M15ProjectHub`):** Khởi tạo, nạp JSON và điều phối dự án sống qua A2A.
- **`PRJ-02` — Quy trình & SOP (`M10KnowledgeWorkspace`):** Kho 24 quy trình vận hành chuẩn OW/SOP.
- **`PRJ-03` — Xuất bản Báo cáo (`M11ReportStudio`):** Xuất báo cáo theo phạm vi miền (Toàn hệ thống / SYS / AI / PRJ) với 4 định dạng thực thi thật: `HTML · CSV · JSON · PDF A4` (xuất PDF A4 chạy trực tiếp qua `@media print` / `window.print()`, tuân thủ tuyệt đối 0% iframe; ẩn hoàn toàn các định dạng chưa triển khai khỏi giao diện người dùng).

## 4. Quy chuẩn Dữ liệu, An toàn & Kiểm định
- **Fallback dữ liệu trống/lỗi & Minh bạch phạm vi số đếm:** Mọi truy vấn API đều có trạng thái `loading`, hiển thị thông báo lỗi rõ ràng khi Bridge offline và không bao giờ suy diễn dữ liệu giả. Biểu đồ BI tại `SYS-02` hiển thị rõ phạm vi tập hoạt động so với tổng sổ `AIOS.db`.
- **Không gian đường dẫn Bridge & Khóa File FCFS (B03):** Hỗ trợ giải phóng khóa có xác nhận tường minh từ Thuyền trưởng Ron (`force: true` kèm `actor: "RON_HUMAN_SOVEREIGN"`, `reason`, `released_at_utc` gửi qua `POST /health/file-lock/release`) và ghi nhận trạng thái mới ngay sau thao tác. Định hướng pha kế tiếp gom toàn bộ endpoint ghi (`kill-switch`, `file-lock/release`) về nhánh `/control-tower/*` và giữ `/health/*` thuần chỉ đọc (có alias tương thích ngược).
- **Kiểm định chất lượng (CI & GP-07):** Mọi thay đổi bắt buộc vượt qua `tsc --noEmit` (0 lỗi), `vite build` (exit code 0), kiểm toán `egm_a2a_bridge.py engineer-audit` (PASS), và bàn giao Verifier độc lập (`CODEX_EXEC` / `KILO_EXEC`) trước khi chốt `VERIFIED`.
