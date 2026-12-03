import cp from 'child_process';

try {
  cp.execSync('docker info', { timeout: 4000, stdio: 'ignore' });
  process.exit(0);
} catch {
  process.exit(1);
}
