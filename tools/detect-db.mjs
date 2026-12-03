import fs from 'fs';
import path from 'path';

try {
  const envPath = path.resolve(process.cwd(), '.env');
  const envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const match = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)/);
  const url = match ? match[1] : '';
  const isCloud =
    url.includes('neon.tech') ||
    url.includes('supabase') ||
    (!url.includes('localhost') && !url.includes('127.0.0.1') && url.length > 0);
  console.log(isCloud ? 'CLOUD' : 'LOCAL');
} catch {
  console.log('LOCAL');
}
