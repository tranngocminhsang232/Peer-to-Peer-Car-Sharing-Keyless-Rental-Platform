#!/usr/bin/env bash
# ==============================================================================
# PRISMA STUDIO - GIAO DIỆN QUẢN TRỊ CSDL (macOS / Linux)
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
echo "      PRISMA STUDIO - GIAO DIỆN QUẢN TRỊ CƠ SỞ DỮ LIỆU (POSTGRESQL)"
echo "=============================================================================="
echo ""

DB_TYPE=$(node tools/detect-db.mjs)

if [ "$DB_TYPE" = "CLOUD" ]; then
  echo "[1/3] Phát hiện Cơ sở dữ liệu Cloud Neon (không cần Docker local)..."
  echo "  [OK] Kết nối trực tiếp CSDL Cloud, bỏ qua Docker Engine!"
  echo ""
else
  echo "[1/3] Kiểm tra Docker Engine..."
  bash tools/require-docker.sh
  echo "  [OK] Docker Engine đã sẵn sàng!"
  echo ""

  echo "[2/3] Khởi động Database PostgreSQL 18 container..."
  docker compose -f infra/compose.yaml up -d postgres
  echo "  [OK] PostgreSQL đã sẵn sàng trên port 5433!"
  echo ""
fi

# Giải phóng port 5555 cũ nếu có và khởi động Prisma Studio
echo "[2/3] Giải phóng port 5555 (nếu có) và khởi động Prisma Studio..."
if command -v lsof >/dev/null 2>&1; then
  lsof -ti:5555 | xargs kill -9 2>/dev/null || true
elif command -v fuser >/dev/null 2>&1; then
  fuser -k 5555/tcp 2>/dev/null || true
fi
pnpm exec prisma studio --browser none --port 5555 &
STUDIO_PID=$!

echo "[3/3] Đang chờ Prisma Studio sẵn sàng trên cổng 5555..."
wait_studio=0
until node -e 'require("net").createConnection(5555, "127.0.0.1").on("connect", () => process.exit(0)).on("error", () => process.exit(1))' 2>/dev/null; do
  sleep 1
  wait_studio=$((wait_studio + 1))
  if [ $wait_studio -ge 30 ]; then
    echo "  [!] Prisma Studio mất quá nhiều thời gian để khởi động."
    break
  fi
done
if [[ "$OSTYPE" == "darwin"* ]]; then
  open http://localhost:5555
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open http://localhost:5555
fi

echo "=============================================================================="
echo "[THÀNH CÔNG] Prisma Studio đã được mở tại http://localhost:5555"
echo "Nhấn Ctrl + C để dừng Prisma Studio"
echo "=============================================================================="
wait $STUDIO_PID
