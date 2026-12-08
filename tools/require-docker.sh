#!/usr/bin/env bash
# Verify Docker access before starting local services.
set -e

if ! command -v docker >/dev/null 2>&1; then
  echo "[!] Không tìm thấy lệnh docker. Hãy cài Docker Engine hoặc Docker Desktop." >&2
  exit 1
fi

if docker_error=$(docker info --format '{{.ServerVersion}}' 2>&1); then
  exit 0
fi

# Only retry the connection while explicitly starting Docker Desktop on macOS.
if [[ "$OSTYPE" == darwin* && -d /Applications/Docker.app ]] &&
  [[ "$docker_error" == *"Cannot connect to the Docker daemon"* ]]; then
  echo "Đang khởi động Docker Desktop (chờ tối đa 60 giây)..."
  open -a Docker
  for ((attempt = 0; attempt < 30; attempt++)); do
    sleep 2
    if docker_error=$(docker info --format '{{.ServerVersion}}' 2>&1); then
      exit 0
    fi
    if [[ "$docker_error" != *"Cannot connect to the Docker daemon"* ]]; then
      break
    fi
  done
fi

printf '\n[!] Không thể truy cập Docker. Lỗi từ Docker CLI:\n%s\n\n' "$docker_error" >&2
case "$docker_error" in
  *"permission denied"*|*"Permission denied"*|*"access is denied"*|*"Access is denied"*)
    echo "Tài khoản hiện tại không có quyền truy cập Docker socket." >&2
    echo "Đây là lỗi quyền truy cập. Chờ daemon không giải quyết được lỗi này." >&2
    echo "Hãy dùng sudo để chạy Docker, ví dụ: sudo docker info" >&2
    echo "Để chạy trình khởi động với quyền quản trị, tại thư mục gốc dự án:" >&2
    echo '  sudo env "PATH=$PATH" ./start-dev.sh     # Khởi động ứng dụng' >&2
    echo '  sudo env "PATH=$PATH" ./start-studio.sh  # Mở Prisma Studio' >&2
    echo '  sudo env "PATH=$PATH" ./reset-db.sh      # Đặt lại CSDL (có bước xác nhận)' >&2
    echo "Trước khi chạy, chọn Node.js >= 24.15.0 trong terminal hiện tại." >&2
    echo 'PATH được truyền vào sudo để giữ phiên bản Node.js/pnpm đang dùng (kể cả nvm).' >&2
    echo "Các tiến trình ứng dụng sẽ chạy với quyền quản trị và có thể tạo file thuộc root." >&2
    ;;
  *"Cannot connect to the Docker daemon"*|*"connection refused"*|*"Is the docker daemon running"*)
    echo "Không kết nối được tới Docker endpoint hiện tại." >&2
    echo "Kiểm tra docker context show, DOCKER_HOST và trạng thái Docker." >&2
    if [[ "$OSTYPE" == linux* ]]; then
      echo "Nếu dùng Docker Engine hệ thống: systemctl is-active docker" >&2
      echo "Nếu dịch vụ chưa chạy: sudo systemctl start docker" >&2
    fi
    ;;
  *)
    echo "Chạy docker info để kiểm tra cấu hình, context và kết nối Docker." >&2
    ;;
esac
exit 1
