import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

export function detectDatabaseType(envContent, environment = process.env) {
  const variables = { ...parseEnv(envContent), ...environment };

  function expandVariable(name, resolving = new Set()) {
    if (resolving.has(name)) {
      throw new Error('Circular environment variable reference.');
    }
    if (variables[name] === undefined) {
      throw new Error('Unresolved environment variable reference.');
    }

    const nextResolving = new Set(resolving).add(name);
    return variables[name].replace(
      /\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g,
      (_, bracedName, plainName) => expandVariable(bracedName ?? plainName, nextResolving),
    );
  }

  const databaseUrl = expandVariable('DATABASE_URL').trim();
  const url = new URL(databaseUrl);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw new Error('Expected a PostgreSQL URL with a hostname.');
  }

  const hostname = url.hostname.toLowerCase();
  const isLocal = hostname === 'localhost' || hostname === '[::1]' || hostname === '127.0.0.1';
  return isLocal ? 'LOCAL' : 'CLOUD';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    const envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
    console.log(detectDatabaseType(envContent));
  } catch {
    console.error('Cannot detect database type. Check DATABASE_URL and its variables in .env.');
    process.exitCode = 1;
  }
}
