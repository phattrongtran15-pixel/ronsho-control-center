# RON-SHO System Control Center — Candidate v0.1

**Trạng thái:** `CANDIDATE_ONLY` · **Human Acceptance:** `PENDING (Quyền nghiệm thu cuối cùng thuộc về Ron)`
**Baseline tham chiếu:** `RS-DESIGN-0.4.1` (không ghi đè baseline cũ; chưa truy cập được thư mục Google Drive trong sandbox)
**Git HEAD nguồn kiểm toán:** `60225319440cd734d618d390b85dcdd747f61791` (`LAPTOP-RON-SPACE`)

## 1. Tổng quan
RON-SHO System Control Center là Human Operating Interface hợp nhất để nhận thức, quản lý, giám sát, kiểm định và điều phối toàn bộ nền tảng **RON AIOS** thông qua 11 phân khu chuyên biệt (`M01`–`M11`), bộ máy liên kết xuyên đối tượng (Shared Selection + Contextual Inspector + History) và lớp Data Adapter đọc-chỉ tách biệt hoàn toàn `DEMO MODE`, `IMPORTED JSON`, và `CONNECTED MODE (:8814)`.

## 2. Phạm vi & Ranh giới trung thực
- **Frontend Read-Only & Candidate**: Không tạo Block 11, không nhân bản `AIOS.db`, không tạo Supervisor song song và không gọi bất kỳ endpoint `POST` mutation nào khi chưa có xác thực contract & thẩm quyền server-side.
- **Giới hạn môi trường Google AI Studio**: Không truy cập trực tiếp được localhost (`8001/5174/8814/8798/8788`) hoặc thư mục Drive riêng tư. Dữ liệu mặc định được gắn nhãn rõ **DEMO FIXTURE** dựng trực tiếp từ `PHYSICAL_AUDIT.json`, `WORKFLOW_CONTRACTS.json` và `Master Blueprint v0.1-candidate`.

## 3. Khởi chạy nhanh
```bash
npm install
npm run dev      # Dev server tại cổng 3000
npm run build    # Xuất gói tĩnh dist/ sẵn sàng triển khai vào sandbox 8814
npx tsx --test src/data/adapter.test.ts
```
