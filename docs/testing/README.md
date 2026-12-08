# Kết quả kiểm chứng hệ thống

Ngày kiểm tra: 08/12/2026. Kết quả và SHA-256 của các file source được ghi trong `verification-2026-12-08.json`.

| Bộ kiểm thử | Kết quả |
| --- | --- |
| Unit/controller | 177/177 |
| PostgreSQL constraints | 18/18 |
| API E2E với PostgreSQL và MinIO thật | 196/196 |
| Browser E2E với Chromium và API thật | 18/18 |

`unit-coverage.log` đo các file JavaScript backend đã được nạp, loại trừ file test: 84,17% dòng; 67,37% nhánh; 76,04% hàm. `service-coverage.log` giới hạn các file `*.service.js`: 82,79% dòng; 72,22% nhánh; 86,19% hàm. Không quy đổi các số này thành coverage frontend hoặc toàn bộ TypeScript nguồn.

Chạy lại unit coverage bằng `pnpm --filter @carsharing/api run test:coverage`; lệnh thất bại nếu coverage dòng dưới 60%. CI có bước lưu log coverage thành artifact; kết quả local này không khẳng định một lượt GitHub Actions mới đã chạy.

API E2E chạy bằng `pnpm --filter @carsharing/api run test:e2e`; constraint chạy bằng `pnpm --filter @carsharing/api run test:constraints`. Phải cấu hình DATABASE_URL, TEST_DATABASE_URL/DATABASE_TEST_URL và S3_* đến database/bucket riêng cho kiểm thử, migrate và seed trước khi chạy. Các bộ test có thao tác dọn dữ liệu nên không dùng database đang sử dụng cho demo hoặc production.

Browser integration: khởi động API/web mới nhất trên môi trường test, đặt UI_BASE_URL, PAYMENT_TEST_API_URL và OWNER_PHOTO_TEST_API_URL tương ứng rồi chạy `pnpm --filter @carsharing/web run test:integration`. Cấu hình này yêu cầu DATABASE_URL là database local có tên chứa test/e2e. PostgreSQL và MinIO phải chạy; các URL upload/download là thật. Bộ test có cả đăng xe qua form, upload, tải lại ảnh đúng nội dung và đổi trạng thái xe.

Các ca bảo mật mới kiểm tra đường đọc GPLX viết hoa/thường và staging; ảnh xe công khai; giả lập thanh toán thiếu session, thiếu CSRF, sai renter và production. Production trả SANDBOX_DISABLED; chức năng demo dùng NODE_ENV=development/test. Giả lập chỉ xử lý payment intent đã tồn tại, không tự tạo giao dịch từ booking ID.

Coverage không thay thế kiểm thử tải, uptime, kiểm toán OWASP hoặc nghiệm thu toàn bộ WCAG. Các phép đo và tích hợp live này chưa được xác nhận trong lượt kiểm chứng.

Unit/controller và API E2E được chạy lại sau khi sửa sắp xếp đánh giá và nâng OpenAPI 3.1. Kết quả constraint/browser ở bảng trên thuộc lượt kiểm chứng trước đó trong cùng ngày. Contract JSON/YAML đã được kiểm tra cấu trúc, tham chiếu và đồng nhất; build và typecheck toàn workspace đạt.
