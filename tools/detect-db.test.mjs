import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { detectDatabaseType } from './detect-db.mjs';

test('the repository environment template resolves to LOCAL', () => {
  const template = fs.readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
  assert.equal(detectDatabaseType(template, {}), 'LOCAL');
});

test('nested variables and unbraced references resolve before classification', () => {
  const content = [
    'LOCAL_HOST=localhost',
    'POSTGRES_HOST=${LOCAL_HOST}',
    'DATABASE_URL="postgresql://user:password@$POSTGRES_HOST:5433/database"',
  ].join('\n');
  assert.equal(detectDatabaseType(content, {}), 'LOCAL');
});

test('quoted remote URLs with whitespace and comments resolve to CLOUD', () => {
  const content = 'DATABASE_URL = "postgresql://user:password@db.example.com/database" # remote';
  assert.equal(detectDatabaseType(content, {}), 'CLOUD');
});

test('only the hostname determines whether a URL is local', () => {
  const content =
    'DATABASE_URL="postgresql://localhost:password@db.example.com/database?application_name=127.0.0.1"';
  assert.equal(detectDatabaseType(content, {}), 'CLOUD');
});

test('loopback IPv4 and IPv6 URLs resolve to LOCAL', () => {
  for (const hostname of ['127.0.0.1', '[::1]']) {
    const content = `DATABASE_URL="postgresql://user:password@${hostname}:5433/database"`;
    assert.equal(detectDatabaseType(content, {}), 'LOCAL');
  }
});

test('exported environment variables take precedence over .env values', () => {
  const content =
    'POSTGRES_HOST=localhost\nDATABASE_URL="postgresql://user:password@${POSTGRES_HOST}/database"';
  assert.equal(detectDatabaseType(content, { POSTGRES_HOST: 'db.example.com' }), 'CLOUD');
  assert.equal(
    detectDatabaseType('', { DATABASE_URL: 'postgresql://user:password@localhost/database' }),
    'LOCAL',
  );
});

test('missing, circular, empty and invalid settings throw', () => {
  for (const content of [
    '',
    'DATABASE_URL=',
    'DATABASE_URL="postgresql://user:password@${MISSING}/database"',
    'POSTGRES_HOST=${POSTGRES_HOST}\nDATABASE_URL="postgresql://user:password@${POSTGRES_HOST}/database"',
    'DATABASE_URL="https://user:password@localhost/database"',
    'DATABASE_URL=invalid',
  ]) {
    assert.throws(() => detectDatabaseType(content, {}));
  }
});
