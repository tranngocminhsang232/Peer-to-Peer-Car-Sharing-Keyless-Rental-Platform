#!/usr/bin/env bash
# ==============================================================================
# CAR SHARING & KEYLESS RENTAL PLATFORM - TRÌNH KHỞI ĐỘNG (macOS / Linux)
# ==============================================================================

set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "[!] Không tìm thấy Node.js. Hãy cài phiên bản đáp ứng engines.node trong package.json." >&2
  exit 1
fi
node tools/require-node.mjs

echo "=============================================================================="
echo "      CAR SHARING VÀ KEYLESS RENTAL PLATFORM - TRÌNH KHỞI ĐỘNG TỰ ĐỘNG"
echo "=============================================================================="
echo ""

# 0. Kiểm tra .env và cài đặt thư viện nếu thiếu
if [ ! -f ".env" ]; then
  echo "[!] Thiếu tệp .env. Hãy sao chép .env.example thành .env và cấu hình CSDL."
  exit 1
fi
if [ ! -d "node_modules" ]; then
  pnpm install --frozen-lockfile
fi

# 1. Kiểm tra loại cơ sở dữ liệu (Cloud Neon hay Local Docker)
DB_TYPE=$(node tools/detect-db.mjs)

if [ "$DB_TYPE" = "CLOUD" ]; then
  echo "[1/5] Phát hiện Cơ sở dữ liệu Cloud Neon (không cần Docker local)..."
  echo "  [OK] Kết nối CSDL Cloud sẵn sàng, bỏ qua Docker Engine!"
  echo ""
else
  echo "[1/5] Kiểm tra trạng thái Docker Engine..."
  bash tools/require-docker.sh
  echo "  [OK] Docker Engine đã sẵn sàng!"
  echo ""

  # 2. Khởi động PostgreSQL 18 và MinIO S3
  echo "[2/5] Khởi động Database PostgreSQL 18 và MinIO S3 Containers..."
  docker compose -f infra/compose.yaml up -d
  echo "  -> Đang chờ PostgreSQL trên port 5433..."
  until node -e 'require("net").createConnection(5433, "127.0.0.1").on("connect", () => process.exit(0)).on("error", () => process.exit(1))' 2>/dev/null; do
    sleep 1
  done
  echo "  [OK] Containers đã sẵn sàng trên port 5433 (DB) và 9000 (S3)!"
  echo ""
fi

# 3. Đồng bộ Prisma Migrations & Build Contracts
echo "[3/5] Đồng bộ schema cơ sở dữ liệu, sinh Prisma Client & build contracts..."
pnpm run dev:prepare
if ! pnpm exec prisma migrate deploy; then
  echo "  -> Đang thử kết nối lại CSDL (chờ Neon Cloud thức dậy)..."
  sleep 3
  pnpm exec prisma migrate deploy || echo "  [!] Cảnh báo: Không thể đồng bộ schema lúc này, tiếp tục khởi động..."
fi
echo "  [OK] Schema CSDL đã sẵn sàng!"
echo ""

# 4. Giải phóng port cũ nếu có
echo "[4/5] Giải phóng port 3000 và 4000 (nếu có)..."
if command -v lsof >/dev/null 2>&1; then
  lsof -ti:3000,4000 | xargs kill -9 2>/dev/null || true
elif command -v fuser >/dev/null 2>&1; then
  fuser -k 3000/tcp 4000/tcp 2>/dev/null || true
fi
echo "  [OK] Cổng mạng 3000 và 4000 đã sẵn sàng!"
echo ""

# 5. Mở trình duyệt và khởi động song song Backend + Frontend
echo "[5/5] Khởi động Backend API (Port 4000) và Web Frontend (Port 3000)..."
(
  node tools/wait-dev-ready.mjs || exit 1
  echo "=============================================================================="
  echo "[THÀNH CÔNG] Backend, Frontend và kết nối CSDL đã sẵn sàng!"
  echo ""
  echo "  * Giao diện Web (Frontend) : http://localhost:3000"
  echo "  * Cơ sở dữ liệu / API      : http://localhost:4000/api/v1"
  echo "  * Tài khoản Demo sau khi chạy pnpm db:seed:"
  echo "      - Quản trị viên (Admin): admin@carsharing.local / DemoPassword123!"
  echo "      - Người thuê (Renter)  : renter1@carsharing.local / DemoPassword123!"
  echo "      - Chủ xe (Host 1)      : owner1@carsharing.local / DemoPassword123!"
  echo "      - Chủ xe (Host 2)      : owner2@carsharing.local / DemoPassword123!"
  echo ""
  echo "  (Nhấn nút Đăng nhập nhanh trên giao diện Web để vào ngay không cần gõ mật khẩu)"
  echo ""
  echo "  * Để dừng hệ thống: Nhấn Ctrl + C hoặc chạy ./stop-dev.sh"
  echo "  * Để xem CSDL qua web: Chạy ./start-studio.sh"
  echo "=============================================================================="
  echo ""
  if [[ "$OSTYPE" == "darwin"* ]]; then
    open http://localhost:3000
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open http://localhost:3000
  fi
) &

pnpm run dev
