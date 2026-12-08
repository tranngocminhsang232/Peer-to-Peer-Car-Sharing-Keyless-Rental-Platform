import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function meetsMinimumVersion(current, minimum) {
  const actual = current.replace(/^v/, '').split('.').map(Number);
  const required = minimum.split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    if (actual[index] !== required[index]) {
      return actual[index] > required[index];
    }
  }
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const minimum = manifest.engines.node.replace(/^>=/, '');
  if (!meetsMinimumVersion(process.versions.node, minimum)) {
    console.error(`[!] Node.js ${process.version} không đáp ứng yêu cầu >= ${minimum}.`);
    console.error(`Node.js đang được dùng: ${process.execPath}`);
    console.error('Hãy chọn phiên bản Node.js phù hợp trước khi chạy lại script.');
    console.error('Nếu dùng nvm: nvm install 24 && nvm use 24');
    if (process.env.SUDO_USER) {
      console.error('sudo có thể đã chọn Node.js hệ thống thay cho phiên bản được chọn bằng nvm.');
      console.error('Sau khi chọn Node.js trong terminal thường, giữ PATH khi chạy lại, ví dụ:');
      console.error('  sudo env "PATH=$PATH" ./start-dev.sh');
    }
    console.error('Đã dừng trước khi chạy pnpm để tránh lỗi node:sqlite do Node.js quá cũ.');
    process.exitCode = 1;
  }
}
