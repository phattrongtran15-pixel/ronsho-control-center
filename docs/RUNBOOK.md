# RUNBOOK.md — RON-SHO System Control Center (v0.1-candidate)

## 1. Chạy phát triển cục bộ
```bash
npm install
npm run dev
```
Ứng dụng chạy tại `http://localhost:3000`.

## 2. Kiểm thử trước khi đóng gói
```bash
npx tsx --test src/data/adapter.test.ts
npm run lint
npm run build
```

## 3. Triển khai vào Sandbox :8814 trên LAPTOP-RON-SPACE
1. Chạy `npm run build` để sinh gói tĩnh `dist/`.
2. Phục vụ `dist/` bằng máy chủ hiện hữu của cổng `8814` (không sửa backend `8001` và không đụng `AIOS.db`).
3. Trên thanh Command Bar, nhấn nút **DEMO FIXTURE** → chọn tab **3. Connected Mode (:8814)** → nhập `http://127.0.0.1:8814` → nhấn **Kết nối đọc-chỉ (GET /report.json)**.
4. Nếu chưa chạy CORS hoặc muốn kiểm tra nhanh snapshot, chọn tab **2. Nhập JSON Snapshot** và tải tệp `report.json` hoặc `PHYSICAL_AUDIT.json`.

## 4. Rollback
- Ứng dụng là frontend đọc-chỉ hoàn toàn độc lập với cơ sở dữ liệu `AIOS.db`.
- Để rollback tại sandbox `8814`, khôi phục thư mục static bundle trước đó mà không cần di trú dữ liệu hay thay đổi cấu hình backend.
