# Hướng dẫn thực hiện Gói M3-F02 dành cho Việt (M3)

## 1. Thông tin gói công việc

- **Mã công việc:** `M3-F02` — Đăng ký, đăng nhập, session và CSRF
- **Issue GitHub liên kết:** Refs #16
- **Tên nhánh git:** `feat/m3-auth-security` (tách từ `develop` mới nhất)
- **Reviewer chính:** Triệu Minh Trí (`Darrkkkk2404`)
- **Kiểm thử bảo mật/integration:** Trần Ngọc Minh Sang (`tranngocminhsang232`)

> **Lưu ý quan trọng:** Bộ code trong thư mục này đã được **tách sạch phần Google OAuth2/OIDC** (vốn thuộc gói `M3-F03` tiếp theo), nên khi đẩy lên chỉ có Auth email/password, Session JWT cookie và CSRF Guard — hoàn toàn độc lập và biên dịch xanh ngay trên `develop`.

---

## 2. Danh sách các file trong thư mục này

```text
feat/m3-auth-security/
├── HUONG_DAN_CHO_VIET_M3_F02.md
└── apps/
    └── api/
        ├── package.json                                  (thêm bcryptjs, jsonwebtoken & types)
        └── src/
            ├── app.module.ts                             (kết nối ConfigModule validate + Pricing/Promotions + AuthModule)
            ├── config/
            │   └── env.validation.ts                     (kiểm tra biến môi trường khi khởi chạy)
            └── auth/
                ├── auth.module.ts
                ├── auth.controller.ts                    (GET /auth/csrf, POST /auth/login, POST /auth/register, POST /auth/logout, GET /auth/me, GET /me)
                ├── auth.service.ts                       (bcrypt hash, JWT access/refresh, RefreshSession DB, CSRF token)
                ├── dto/
                │   └── auth.dto.ts
                ├── decorators/
                │   ├── current-user.decorator.ts
                │   └── public-csrf.decorator.ts
                └── guards/
                    ├── csrf.guard.ts
                    ├── optional-session.guard.ts
                    └── session.guard.ts
```

_(Đã cập nhật sẵn `PricingModule` và `PromotionsModule` từ `develop` sau khi PR #29 `M2-F02` được merge; bạn chỉ cần `git pull origin develop` mới nhất rồi copy đè là khớp ngay.)_

---

## 3. Các bước thao tác Git chi tiết

### Bước 1: Kéo `develop` mới nhất và tạo nhánh mới

```bash
git checkout develop
git pull origin develop
git checkout -b feat/m3-auth-security
```

### Bước 2: Copy code vào repository

Copy thư mục `apps/` trong `feat/m3-auth-security/` dán đè vào thư mục gốc của repository.
_(File `apps/api/src/app.module.ts` đã giữ sẵn `PricingModule` và `PromotionsModule` từ `develop` sau PR #29; nếu `develop` có thêm module mới khác nữa thì giữ lại các module đó trong mảng `imports`)._

### Bước 3: Cài dependencies mới (`bcryptjs`, `jsonwebtoken`) và kiểm tra

```bash
# Cài đặt package và tự cập nhật pnpm-lock.yaml
pnpm install

# Kiểm tra format, build và typecheck
pnpm run format
pnpm run format:check
pnpm run build
pnpm run typecheck
```

### Bước 4: Commit và Push lên GitHub

```bash
git add .
git commit -m "feat(auth): triển khai đăng ký, đăng nhập, session cookie và CSRF guard (Refs #16)"
git push -u origin feat/m3-auth-security
```

### Bước 5: Mở Pull Request trên GitHub

- **Base branch:** `develop`
- **Compare branch:** `feat/m3-auth-security`
- **Tiêu đề PR:** `[M3-F02] Đăng ký, đăng nhập, session và CSRF`
- **Nội dung PR:**

```markdown
## Mục tiêu

Triển khai luồng xác thực người dùng bằng email/mật khẩu, quản lý phiên làm việc qua HttpOnly cookies (Access/Refresh JWT) và cơ chế bảo vệ CSRF Double Submit Cookie.

Refs #16

## Thay đổi

- Triển khai `AuthModule`, `AuthController`, `AuthService` với các route: `GET /api/v1/auth/csrf`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` (và `/api/v1/me`).
- Triển khai `SessionGuard`, `OptionalSessionGuard`, `CsrfGuard`, `@CurrentUser()` và `@PublicCsrf()`.
- Bổ sung `env.validation.ts` và kích hoạt validation trong `AppModule`.
- Tách phần Google OAuth2/OIDC sang gói kế tiếp (`M3-F03`).

## Kiểm chứng local

- `pnpm install`: Đã cập nhật `pnpm-lock.yaml` với `bcryptjs` và `jsonwebtoken`.
- `pnpm run format:check`: PASS.
- `pnpm run build`: PASS (`contracts`, `api`, `web`).
- `pnpm run typecheck`: PASS.
```

- **Reviewers:** Gán **Triệu Minh Trí (`Darrkkkk2404`)** làm Reviewer chính.
- **Sau khi `M3-F02` được merge**: Nhớ chuyển Issue #16 sang trạng thái kiểm thử tiếp hoặc mở nhánh mới `feat/m3-google-oidc` cho `M3-F03`.
