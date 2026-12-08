# Car Sharing & Keyless Rental Platform

Nền tảng chia sẻ và cho thuê xe tự lái trực tuyến với công nghệ nhận xe qua khóa ảo không tiếp xúc (Keyless Rental).

Hệ thống được thiết kế theo kiến trúc **Monorepo** với đầy đủ các phân hệ từ Web Frontend, Backend API, Cơ sở dữ liệu quan hệ, Lưu trữ tệp tin S3 và Bộ kiểm thử tự động toàn diện.

---

## 🏗️ Kiến trúc Hệ thống (Monorepo)

```text
├── apps/
│   ├── web/           # Frontend: Next.js 16 (App Router, Turbopack, React 19, Tailwind CSS)
│   └── api/           # Backend: NestJS 12 (Modular Monolith, RESTful API, Swagger/OpenAPI)
├── packages/
│   └── contracts/     # DTO Contracts & OpenAPI Type Definitions dùng chung
├── prisma/            # Schema CSDL, Migrations PostgreSQL và Seed dữ liệu mẫu
├── infra/             # Docker Compose (PostgreSQL 18 & MinIO S3 Storage)
├── tools/             # Script hỗ trợ sinh OpenAPI contract và nạp dữ liệu ảnh
└── *.bat / *.sh       # Kịch bản khởi chạy tự động dành cho Windows, macOS và Linux
```

---

## 🚀 Các Tính Năng Chính Của Hệ Thống

1. **Xác thực & Năng lực kép (Capability Model):**
   - Đăng ký/đăng nhập Email/Mật khẩu; Google OIDC cần cấu hình client và kiểm tra live theo [hướng dẫn Google OAuth](docs/setup/google-oauth.md).
   - Phiên bảo mật Cookie `HttpOnly`, phòng thủ CSRF Token gắn phiên (`X-CSRF-Token`).
   - Một tài khoản duy nhất có thể vừa thuê xe (Renter) vừa cho thuê xe của mình (Owner).
2. **Xác thực Bằng lái xe (KYC GPLX Flow):**
   - Định dạng chuẩn 12 số của Bộ GTVT, kiểm tra độ tuổi $18 \le tuổi \le 70$, hạn bằng lái $\ge 30$ ngày.
   - Guard `KycVerifiedGuard` bảo vệ chốt chặn đặt xe, yêu cầu xác thực bằng lái trước khi thuê.
3. **Quản lý Phương tiện Dành cho Chủ xe (Owner Dashboard & Fleet):**
   - Đăng ký xe mới, tải ảnh xe, định giá theo ngày.
   - Quản lý trạng thái xe (`DRAFT`, `PUBLISHED`, `ARCHIVED`).
   - Quản lý lịch xe: Chặn lịch bảo dưỡng / bận cá nhân (`OWNER_BLOCK`), chống xung đột lịch.
4. **Tìm kiếm & Lọc xe Thông minh:**
   - Lọc theo thành phố, khoảng thời gian thuê, loại xe (Sedan, SUV, Crossover...), hộp số (Tự động/Số sàn), số chỗ ngồi và các tiện nghi (GPS, Camera hành trình, Ghế trẻ em...).
   - Sắp xếp theo giá, độ phổ biến hoặc điểm trung bình từ review của các chuyến COMPLETED. Sắp xếp rating thực hiện trước phân trang; xe chưa có review đứng sau xe đã được đánh giá. Khi bằng điểm, ưu tiên số review rồi ngày tạo và ID để thứ tự ổn định.
5. **Động cơ Tính giá & Voucher Khuyến mãi:**
   - Báo giá thời gian thực (`POST /pricing/quote`).
   - Tự động cộng phụ phí cao điểm cuối tuần (10%), hỗ trợ 3 gói bảo hiểm (Basic, Standard, Premium).
   - Áp dụng mã giảm giá voucher (`WELCOME2026`, `CARSHARE50K`, `VIPSUMMER`).
6. **Quy trình Đặt xe & Vòng đời Chuyến đi (Booking Lifecycle):**
   - Chống tự thuê xe của chính mình (`SELF_BOOKING_FORBIDDEN`).
   - Khóa lịch giữ chỗ nguyên tử bằng PostgreSQL Range Exclusion Constraint (`tstzrange` GiST).
   - Hỗ trợ cơ chế Idempotency với `Idempotency-Key` và SHA-256 request hash chống trùng lặp đơn.
   - Quy trình duyệt / từ chối / hủy đơn chặt chẽ có audit log.
7. **Cổng thanh toán Mô phỏng (Payment Gateway Sandbox & Escrow):**
   - Luồng web tạo `FULL_PAYMENT` gồm tiền thuê, phí và cọc; API cũng hỗ trợ `RENTAL_FEE` và `DEPOSIT`.
   - Thanh toán và hoàn cọc là Sandbox, chưa đối soát ngân hàng thật. Giả lập yêu cầu đúng renter, session và CSRF; bị tắt khi `NODE_ENV=production`.
8. **Bàn giao & Nhận xe Tự phục vụ (Keyless Remote Control):**
   - Checklist kiểm tra xe trước chuyến (Check-in Inspection): Chụp ảnh 4 góc xe, ghi nhận số ODO và lượng nhiên liệu/pin.
   - Điều khiển mở khóa / khóa xe từ xa (Keyless Remote) dành riêng cho người thuê trong khung giờ đặt.
9. **Trả xe & Quyết toán Cọc (Return Inspection & Deposit Settlement):**
   - Checklist kiểm tra xe sau chuyến (Check-out Inspection).
   - Chủ xe kiểm tra tình trạng xe, đề xuất cấn trừ phụ phí xăng / hư hại (nếu có) và hoàn cọc tự động cho khách.
10. **Đánh giá Hai chiều & Bảng Thống kê (Two-Way Reviews & Dashboard):**
    - Khách thuê đánh giá chất lượng xe & chủ xe; Chủ xe đánh giá ý thức của người thuê.
    - Dashboard chủ xe hiển thị doanh thu từ chuyến hoàn tất, doanh thu dự kiến, số chuyến và tỷ lệ phê duyệt yêu cầu đã xử lý. Chưa có phép tính tỷ lệ lấp đầy lịch.

---

## ⚡ Hướng Dẫn Khởi Chạy Nhanh (Windows, macOS, Linux)

Dự án đã tích hợp sẵn các bộ kịch bản tự động hóa cho tất cả các hệ điều hành:

Trước lần chạy đầu tiên, tạo `.env` từ `.env.example` và kiểm tra các giá trị cấu hình.
Trên macOS/Linux:

```bash
cp .env.example .env
```

Trên Windows, sao chép `.env.example` thành `.env` bằng File Explorer hoặc lệnh
`copy .env.example .env` trong Command Prompt.

### 🪟 Dành cho Windows:

Lần đầu, sao chép `.env.example` thành `.env`, kiểm tra cấu hình local và mở Docker Desktop. Sau đó nhấp đúp:

- **`start-dev.bat`**: Tự động kiểm tra Docker Desktop, khởi động PostgreSQL & MinIO, đồng bộ CSDL, chạy Backend + Frontend và tự động mở trình duyệt tại `http://localhost:3000`.
- **`stop-dev.bat`**: Dừng an toàn toàn bộ Backend, Frontend và Docker containers.
- **`start-studio.bat`**: Mở giao diện đồ họa quản trị CSDL (Prisma Studio) tại `http://localhost:5555`.
- **`reset-db.bat`**: Khôi phục CSDL về dữ liệu mẫu ban đầu (5 tài khoản, gồm Admin, và 13 xe); chỉ dùng trên database demo.

### 🍎 Dành cho macOS & 🐧 Linux:

Mở Terminal tại thư mục dự án và thực thi lệnh (các file đã được cấp sẵn quyền thực thi `chmod +x`):

```bash
# Tạo cấu hình local và kiểm tra các giá trị trước khi chạy
cp .env.example .env

# Đảm bảo script có quyền thực thi sau khi giải nén
chmod +x start-dev.sh stop-dev.sh start-studio.sh reset-db.sh

# Khởi động toàn bộ hệ thống (Docker, CSDL, Backend, Frontend & mở trình duyệt)
./start-dev.sh

# Dừng an toàn hệ thống
./stop-dev.sh

# Mở giao diện đồ họa quản trị cơ sở dữ liệu (Prisma Studio)
./start-studio.sh

# Khôi phục dữ liệu mẫu ban đầu
./reset-db.sh
```

`start-dev.sh` áp dụng migrations nhưng không tự nạp dữ liệu mẫu. Với CSDL mới,
chạy `pnpm db:seed` tại thư mục gốc trước khi sử dụng các tài khoản demo. Chỉ dùng
`reset-db.sh` khi muốn xóa và tạo lại schema trước khi seed. Thông báo thành công
của launcher xuất hiện sau khi kiểm tra health, danh sách xe và CSRF qua frontend.

### Phát hiện cơ sở dữ liệu local và remote

Các script `start-dev`, `start-studio` và `reset-db` trên Windows, macOS và Linux
dùng chung `tools/detect-db.mjs`. Công cụ đọc `.env` tại thư mục gốc dự án,
mở rộng tham chiếu `${TEN_BIEN}` hoặc `$TEN_BIEN`, rồi kiểm tra hostname của
`DATABASE_URL`. Biến đã được export trong môi trường chạy được ưu tiên hơn giá trị
trong `.env`.

Ví dụ sau được nhận diện là `LOCAL`:

```dotenv
POSTGRES_HOST=localhost
DATABASE_URL="postgresql://carsharing:carsharing_local_password@${POSTGRES_HOST}:5433/carsharing_dev?schema=public"
```

Hostname `localhost`, `127.0.0.1` và `[::1]` được phân loại `LOCAL` để script
khởi động Docker. Hostname khác được phân loại `CLOUD` để bỏ qua bước khởi động
Docker local. Nhãn `CLOUD` cũng bao gồm PostgreSQL trên máy khác trong mạng LAN.
Phân loại này chỉ quyết định luồng khởi động, không kiểm tra kết nối hay xác nhận
dịch vụ lưu trữ S3 đã sẵn sàng.

Trước đây, script kiểm tra chuỗi URL khi `${POSTGRES_HOST}` chưa được mở rộng.
Vì chuỗi này không chứa chữ `localhost`, cấu hình mẫu local bị nhận diện nhầm
thành `CLOUD`. Công cụ hiện kiểm tra hostname sau khi mở rộng biến, nên chữ
`localhost` trong mật khẩu hoặc query cũng không làm sai kết quả.

Nếu thiếu URL, URL sai định dạng, hoặc biến tham chiếu bị thiếu hay tham chiếu
vòng, script dừng với thông báo lỗi. Kiểm tra lại `DATABASE_URL` và các biến liên
quan trong `.env`. Công cụ không thực thi nội dung `.env` như lệnh shell và không
in URL hoặc mật khẩu ra thông báo lỗi.

Có thể kiểm tra độc lập mà không cần Docker hay kết nối cơ sở dữ liệu:

```bash
node tools/detect-db.mjs
node tools/detect-db.test.mjs
```

### Kiểm tra quyền truy cập Docker trên macOS/Linux

Các script `.sh` kiểm tra Docker bằng `bash tools/require-docker.sh` trước khi
khởi động container local. Nếu Docker CLI chưa được cài, tài khoản không có quyền
truy cập socket, hoặc endpoint không kết nối được, script dừng và hiển thị lỗi gốc.
Lỗi quyền truy cập không kích hoạt vòng lặp chờ daemon.

```bash
docker info
# Nếu báo permission denied, so sánh với kết quả chạy có quyền quản trị:
sudo docker info
# Kiểm tra các tình huống lỗi bằng Docker CLI giả lập:
bash tools/require-docker.test.sh
```

Nếu `sudo docker info` thành công nhưng `docker info` thất bại, cần xử lý quyền
truy cập Docker của tài khoản hiện tại. Trên Linux dùng Docker Engine hệ thống,
kiểm tra dịch vụ bằng `systemctl is-active docker` và khởi động khi cần bằng
`sudo systemctl start docker`. Với Docker rootless, Docker Desktop hoặc Docker
remote, kiểm tra thêm `docker context show` và `DOCKER_HOST` để xác định endpoint
đang dùng. Trên macOS, script vẫn tự mở Docker Desktop và chờ tối đa 60 giây khi
Docker CLI báo không kết nối được daemon.

Nếu chạy toàn bộ launcher bằng `sudo` và dùng Node.js qua `nvm`, chọn Node.js
`>= 24.15.0` trước, rồi truyền PATH hiện tại vào môi trường quản trị:

```bash
nvm install 24
nvm use 24
node --version
sudo env "PATH=$PATH" node --version
sudo env "PATH=$PATH" ./start-dev.sh
```

Hai lệnh kiểm tra phiên bản phải dùng cùng Node.js đáp ứng yêu cầu dự án.
Lệnh `sudo ./start-dev.sh` có thể chọn Node.js hệ thống cũ hơn, khiến pnpm lỗi
`No such built-in module: node:sqlite`. Khi chạy launcher bằng sudo, các tiến trình
ứng dụng chạy với quyền quản trị và file được tạo có thể thuộc root.

Các launcher `.sh` kiểm tra phiên bản Node.js theo `engines.node` trong
`package.json` ngay khi bắt đầu. Nếu phiên bản quá cũ, script dừng trước bước
Docker, pnpm và thay đổi CSDL, đồng thời hiển thị phiên bản và đường dẫn Node.js
đang dùng. Khi chạy qua sudo, thông báo cũng giải thích cách giữ PATH của nvm.
Kiểm tra riêng bằng `node tools/require-node.mjs` và chạy kiểm thử bằng
`node tools/require-node.test.mjs`.

---

## 💻 Hướng Dẫn Khởi Chạy Thủ Công (Terminal)

### 1. Yêu cầu môi trường

- **Node.js**: Phiên bản `>= 24.15.0`
- **pnpm**: Phiên bản `>= 12.0.0` (pin `12.15.0`)
- **Docker Desktop**: Đang chạy

### 2. Cài đặt và chuẩn bị

Tạo `.env` từ `.env.example` (`Copy-Item .env.example .env` trong PowerShell hoặc `cp .env.example .env` trên macOS/Linux). Kiểm tra `DATABASE_URL`, `S3_*` và khóa JWT. Không commit `.env`; Google OAuth là tùy chọn và cần client riêng.

```bash
# Cài đặt toàn bộ dependencies cho monorepo
pnpm install

# Sinh Prisma Client và build contracts dùng chung trước khi chạy ứng dụng
pnpm run dev:prepare

# Khởi động cơ sở dữ liệu PostgreSQL (port 5433) và MinIO S3 (port 9000/9001)
docker compose -f infra/compose.yaml up -d

# Đồng bộ schema CSDL và nạp dữ liệu mẫu ban đầu
pnpm exec prisma migrate deploy
pnpm db:seed

# Sinh Prisma Client và build package contract trước khi chạy ứng dụng
pnpm dev:prepare
```

### 3. Khởi chạy ứng dụng

```bash
# Khởi chạy đồng thời cả Backend và Frontend
pnpm run dev

# Hoặc khởi chạy riêng từng phân hệ:
pnpm --filter @carsharing/api run start:dev  # API Backend tại http://localhost:4000 (Swagger: /api/v1/docs)
pnpm --filter @carsharing/web run dev        # Web Frontend tại http://localhost:3000
```

---

## 🔑 Tài Khoản Thử Nghiệm Có Sẵn (Demo Accounts)

Hệ thống có 5 tài khoản thử nghiệm với mật khẩu chung `DemoPassword123!`. Các tài khoản demo không dùng cho production:

| Vai trò thử nghiệm        | Họ và tên | Email đăng nhập            | Trạng thái KYC            |
| :------------------------ | :-------- | :------------------------- | :------------------------ |
| **Khách thuê 1 (Renter)** | Thuê 1    | `renter1@carsharing.local` | Đã xác thực (VERIFIED)    |
| **Khách thuê 2 (Renter)** | Thuê 2    | `renter2@carsharing.local` | Chưa xác thực (NONE)      |
| **Chủ xe 1 (Owner)**      | Chủ 1     | `owner1@carsharing.local`  | Đã xác thực (Sở hữu 6 xe) |
| **Chủ xe 2 (Owner)**      | Chủ 2     | `owner2@carsharing.local`  | Đã xác thực (Sở hữu 6 xe) |
| **Quản trị viên**        | Admin     | `admin@carsharing.local`   | Có quyền duyệt KYC       |

---

## 🧪 Kiểm Thử Hệ Thống (Testing)

```bash
# Kiểm tra kiểu dữ liệu tĩnh TypeScript toàn bộ workspace
pnpm run typecheck

# Chạy backend unit, PostgreSQL constraints và API e2e
pnpm run test

# Chạy bộ kiểm thử tự động trên trình duyệt Chromium (Playwright E2E)
pnpm run test:smoke

# Kiểm tra an ninh (phòng thủ CSRF, HttpOnly cookies, phân quyền truy cập)
pnpm run test:security

# Đo coverage backend; yêu cầu tối thiểu 60% dòng trong phạm vi đo
pnpm --filter @carsharing/api run test:coverage
```

Các bộ integration/E2E có thao tác dọn dữ liệu: cấu hình database và bucket riêng cho kiểm thử, không chạy trên database đang sử dụng. Phạm vi và bằng chứng đo nằm trong [tài liệu kiểm thử](docs/testing/README.md).

## API contract

Contract OpenAPI 3.1 được lưu ở `packages/contracts/openapi.json` và `openapi.yaml`; kiểu dùng chung nằm trong `src/schema.ts`. Swagger live tại `http://localhost:4000/api/v1/docs`.

```bash
pnpm export:openapi
pnpm validate:openapi
pnpm --filter @carsharing/contracts generate
pnpm --filter @carsharing/contracts build
```

Lệnh export biên dịch source hiện tại trước khi xuất và chuyển schema nullable/bounds sang JSON Schema của OpenAPI 3.1. Các lệnh không thay đổi hợp đồng dữ liệu HTTP hoặc công thức giá.
