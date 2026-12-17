# RUNBOOK.md — RON AIOS 1-App 3-Domain Control Center (v3.0)

**Thương hiệu:** `RON AIOS · MISSION-GOVERNED CAPABILITY OPERATING SYSTEM`
**Kiến trúc cổng chuẩn:**
- `:3000` — **RON AIOS 1-App Control Center** (Express + React 19, 0% iframe, phục vụ toàn bộ 3 Miền & Settings hợp nhất `MR-02`).
- `:8791` — **RON-SHO Workspace Backend** (được proxy đồng nguồn qua `/api/v1/workspace/*` cho AI Communication SSE, System Arsenal `SC-03B`, Soul 5-Tầng, 8 Modes & More).
- `:8001` — **RON-SHO MCP HTTP Bridge** (`/api/v2/aios-adapter/*`, `/health`, `/health/kill-switch` HTTP 423 -> SQLite `AIOS.db` WAL).

## 1. Khởi chạy Vận hành Cục bộ
```bash
cd products/ronsho-control-center
npm install
npm run dev
```
Truy cập trực tiếp tại `http://127.0.0.1:3000`.

## 2. Kiểm định Chất lượng & Hợp đồng trước Xuất xưởng
```bash
node node_modules/typescript/bin/tsc --noEmit
npm run build
"C:\Program Files\RON-SHO MCP Bridge\.venv\Scripts\python.exe" ..\..\capabilities\tools\egm_a2a_bridge.py engineer-audit --target src
```
- Mọi bài test chạm SQLite bắt buộc chạy trên **Temp DB riêng (GP-04)**, tuyệt đối không ghi thử nghiệm vào `AIOS.db` thật.
- Kiểm chứng 5 đầu mối HTTP 200:
  1. `http://127.0.0.1:3000/`
  2. `http://127.0.0.1:3000/api/system/automation-control?refresh=1` (UTF-8 tiếng Việt nguyên vẹn)
  3. `http://127.0.0.1:3000/api/v1/workspace/bootstrap`
  4. `http://127.0.0.1:8791/health`
  5. `http://127.0.0.1:8001/health`

## 3. Vận hành 22 Mục Settings Hợp nhất (`MR-02`) & Khôi phục
- Mở **Settings (`Ctrl+,`)** từ thanh trái, thanh trên hoặc tab `MR-02`:
  - Thứ tự ưu tiên phạm vi: `Policy > Session > Project > User > Default`.
  - Hỗ trợ đầy đủ 4 thao tác: **Đọc · Ghi · Tải lại bền vững · Khôi phục mặc định** (`Data & Snapshots -> Reset`, hoặc xuất/nhập JSON cấu hình).
- Khi cần đóng băng khẩn cấp toàn hệ thống, bấm nút **AN TOÀN / ĐÓNG BĂNG (HTTP 423)** trên thanh CommandBar để khóa tức thì mọi thao tác ghi trên cả 3 Miền.
