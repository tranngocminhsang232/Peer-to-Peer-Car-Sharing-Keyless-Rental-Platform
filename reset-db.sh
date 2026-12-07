#!/usr/bin/env bash
# ==============================================================================
# RESET DATABASE VÀ SEED LẠI DỮ LIỆU MẪU (macOS / Linux)
# ==============================================================================

set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

echo "=============================================================================="
echo "      KHÔI PHỤC DỮ LIỆU MẪU BAN ĐẦU - RESET VÀ SEED DATABASE"
echo "=============================================================================="
echo ""
echo "CẢNH BÁO: Thao tác này sẽ xóa toàn bộ đơn đặt xe thử nghiệm và khôi phục"
echo "          về các tài khoản Demo và xe gốc."
echo ""
read -p "Bạn có chắc chắn muốn khôi phục không? (y/N): " confirm
if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
  echo "Đã hủy thao tác."
  exit 0
fi

DB_TYPE=$(node -e "const fs = require('fs'); const env = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : ''; const m = env.match(/DATABASE_URL=[\"']?([^\"'\r\n]+)/); const url = m ? m[1] : ''; const isCloud = url.includes('neon.tech') || url.includes('supabase') || (!url.includes('localhost') && !url.includes('127.0.0.1') && url.length > 0); console.log(isCloud ? 'CLOUD' : 'LOCAL');")

if [ "$DB_TYPE" = "CLOUD" ]; then
  echo ""
  echo "[1/3] Phát hiện Cơ sở dữ liệu Cloud Neon (không cần Docker local)..."
  echo "  [OK] Kết nối trực tiếp CSDL Cloud, bỏ qua Docker Engine!"
else
  echo ""
  echo "[1/3] Kiểm tra Docker Containers..."
  docker compose -f infra/compose.yaml up -d postgres >/dev/null 2>&1
  echo "  -> Đang chờ PostgreSQL trên port 5433..."
  until node -e 'require("net").createConnection(5433, "127.0.0.1").on("connect", () => process.exit(0)).on("error", () => process.exit(1))' 2>/dev/null; do
    sleep 1
  done
  echo "  [OK] PostgreSQL đã sẵn sàng!"
fi

echo ""
echo "[2/4] Dừng tạm tiến trình trên cổng 3000, 4000, 5555 (nếu có)..."
if command -v lsof >/dev/null 2>&1; then
  lsof -ti:3000,4000,5555 | xargs kill -9 2>/dev/null || true
elif command -v fuser >/dev/null 2>&1; then
  fuser -k 3000/tcp 4000/tcp 5555/tcp 2>/dev/null || true
fi

echo ""
echo "[3/4] Xóa và tạo lại schema CSDL..."
pnpm exec prisma migrate reset --force --skip-seed

echo ""
echo "[4/4] Nạp lại dữ liệu mẫu ban đầu..."
pnpm db:seed

echo ""
echo "=============================================================================="
echo "[THÀNH CÔNG] Dữ liệu đã được làm mới hoàn toàn về trạng thái ban đầu!"
echo "=============================================================================="
