# Google OAuth — cấu hình và nghiệm thu

## Trạng thái

Callback mock đã bị loại bỏ. Backend dùng Google Auth Library để đổi authorization code và xác minh ID token; kiểm tra audience/issuer/chữ ký/hạn token qua library, thêm nonce, state ngẫu nhiên và PKCE S256. Cookie context HttpOnly/SameSite=Lax hết hạn sau 10 phút; callback xóa cookie, không ghi code/token vào log. Thiếu cấu hình trả 503, callback không hợp lệ trả 401.

Account được nhận diện bằng cặp provider/sub. Không tự liên kết tài khoản mật khẩu trùng email. Nếu nhận `GOOGLE_ACCOUNT_LINK_REQUIRED`, đăng nhập bằng phương thức ban đầu; tính năng liên kết tài khoản có xác nhận riêng chưa thuộc thay đổi này.

## Tạo OAuth Client

1. Vào Google Cloud Console, tạo/chọn project; mở Google Auth Platform.
2. Cấu hình Branding, email hỗ trợ và Audience. Với ứng dụng External đang Testing, thêm tài khoản cần demo vào Test users.
3. Tạo Client loại Web application.
4. Authorized redirect URI cho local: `http://localhost:3000/api/v1/auth/google/callback`. URI phải trùng chính xác, kể cả port/path.
5. Lấy Client ID và Client Secret; lưu trong `.env` local, không commit hoặc gửi vào chat.

```dotenv
GOOGLE_CLIENT_ID=<client-id-thật>
GOOGLE_CLIENT_SECRET=<client-secret-thật>
GOOGLE_CALLBACK_URL=http://localhost:3000/api/v1/auth/google/callback
CORS_ORIGIN=http://localhost:3000
```

Backend hỗ trợ tên cũ `GOOGLE_REDIRECT_URI` nếu chưa có `GOOGLE_CALLBACK_URL`; nên thống nhất dùng tên mới. Production dùng HTTPS, secret riêng và `NODE_ENV=production` để cookie Secure được bật. Khi chạy nhiều instance, cấu hình JWT_ACCESS_SECRET đồng nhất, mạnh và riêng cho môi trường.

Google login từ chối JWT_ACCESS_SECRET mặc định của repo hoặc ngắn hơn 32 ký tự. Thay bằng giá trị ngẫu nhiên riêng trong `.env`; việc đổi khóa làm các session cũ hết hiệu lực. Không dùng giá trị secret trong file ví dụ làm secret production.

## Kiểm tra thực

1. Khởi động lại backend sau khi cấu hình; database phải hoạt động.
2. Mở web qua `http://localhost:3000`, không đổi sang hostname khác giữa luồng.
3. Mở Đăng nhập → Đăng nhập bằng Google; chọn tài khoản Test user chưa trùng tài khoản mật khẩu của app.
4. Chấp thuận tại Google. Kiểm tra callback quay về web, tên tài khoản và `/api/v1/auth/me` trả user thật.
5. Đăng xuất rồi đăng nhập lại cùng Google account; ID user phải giữ nguyên, không tạo user mới.
6. Thử hủy tại Google, callback thiếu/sai state và URL mock cũ: không được nhận session.
7. Ghi commit, môi trường, thời điểm, kết quả và ảnh đã che thông tin nhạy cảm.

Unit tests sử dụng provider double để kiểm tra nhánh kiểm soát; không thay thế lượt đăng nhập Google thật. Cấu hình placeholder không cho phép đăng nhập Google thật. Cần hoàn tất các bước kiểm tra trên với OAuth Client của môi trường triển khai để xác nhận đăng nhập live.

Tài liệu chính thức:

- https://developers.google.com/identity/openid-connect/openid-connect
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://github.com/googleapis/google-auth-library-nodejs
