import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';

/**
 * Car Sharing Platform - Platform Readiness Check Tool (M4-F06)
 *
 * Verifies environment readiness, DB connectivity through the health endpoint,
 * request-id tracing propagation, and the standard error envelope.
 * Strictly guarantees no secret values are leaked into logs or workflows.
 */

function maskSecret(val) {
  if (!val) return '[NOT_SET]';
  if (val.length <= 8) return '********';
  return `${val.slice(0, 3)}***${val.slice(-3)}`;
}

export async function checkEnvironmentConfig(silent = false) {
  const requiredVars = [
    { key: 'DATABASE_URL', isSecret: true },
    { key: 'JWT_SECRET', isSecret: true },
  ];

  let allConfigured = true;
  for (const item of requiredVars) {
    const val = process.env[item.key];
    const isSet = Boolean(val && val.trim().length > 0);
    if (!isSet) {
      allConfigured = false;
      if (!silent) console.error(`  [FAIL] Environment check: ${item.key} is not set`);
    } else {
      if (!silent) {
        const display = item.isSecret ? maskSecret(val) : val;
        console.log(`  [PASS] Environment check: ${item.key} is configured (${display})`);
      }
    }
  }

  return allConfigured;
}

export function requestHttp(urlStr, options = {}) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(urlStr);
    const client = parsedUrl.protocol === 'https:' ? https : http;
    const timeoutMs = options.timeoutMs || 5000;

    const req = client.request(
      urlStr,
      {
        method: options.method || 'GET',
        headers: options.headers || {},
        timeout: timeoutMs,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            headers: res.headers,
            body: data,
          });
        });
      },
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`HTTP request timed out after ${timeoutMs}ms`));
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.end();
  });
}

export async function checkHealthEndpoint(baseUrl, timeoutMs = 5000, silent = false) {
  const requestId = `readiness-${crypto.randomUUID()}`;
  const healthUrl = `${baseUrl.replace(/\/$/, '')}/api/v1/health`;

  try {
    const res = await requestHttp(healthUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Request-Id': requestId,
      },
      timeoutMs,
    });

    if (res.statusCode !== 200) {
      return {
        ok: false,
        detail: `Expected HTTP 200, got HTTP ${res.statusCode}. Body: ${res.body.slice(0, 200)}`,
        requestId: res.headers['x-request-id'] || undefined,
      };
    }

    const json = JSON.parse(res.body);
    const healthData = json.data || json;

    if (healthData.status !== 'UP' || healthData.services?.database !== 'UP') {
      return {
        ok: false,
        detail: `Service reports unhealthy status: ${JSON.stringify(healthData)}`,
        requestId: res.headers['x-request-id'] || undefined,
      };
    }

    const returnedRequestId = res.headers['x-request-id'];
    if (returnedRequestId && returnedRequestId !== requestId) {
      return {
        ok: false,
        detail: `X-Request-Id mismatch: sent ${requestId}, received ${returnedRequestId}`,
        requestId: returnedRequestId,
      };
    }

    return {
      ok: true,
      detail: `Health endpoint OK (database: UP, status: UP)`,
      requestId: returnedRequestId || requestId,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      detail: `Failed to connect to health endpoint: ${message}`,
    };
  }
}

export async function checkErrorEnvelopeAndRequestId(baseUrl, timeoutMs = 5000, silent = false) {
  const probeId = `probe-${crypto.randomUUID()}`;
  const notFoundUrl = `${baseUrl.replace(/\/$/, '')}/api/v1/non-existent-probe-${Date.now()}`;

  try {
    const res = await requestHttp(notFoundUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Request-Id': probeId,
      },
      timeoutMs,
    });

    if (res.statusCode !== 404) {
      return {
        ok: false,
        detail: `Expected 404 for non-existent route, received ${res.statusCode}`,
      };
    }

    const json = JSON.parse(res.body);
    if (!json.error || typeof json.error.code !== 'string' || !json.requestId) {
      return {
        ok: false,
        detail: `Response does not match error envelope { error: { code }, requestId }: ${res.body.slice(0, 150)}`,
      };
    }

    if (json.requestId !== probeId) {
      return {
        ok: false,
        detail: `Request ID in error envelope (${json.requestId}) did not match sent ID (${probeId})`,
      };
    }

    return {
      ok: true,
      detail: `Standard error envelope verified with propagating Request ID (${probeId})`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      detail: `Error envelope check failed: ${message}`,
    };
  }
}

export async function runReadinessCheck(options = {}) {
  const silent = options.silent || false;
  const baseUrl =
    options.apiBaseUrl ||
    process.env.API_BASE_URL ||
    `http://localhost:${process.env.PORT || process.env.API_PORT || 4000}`;
  const timeoutMs = options.timeoutMs || 5000;

  if (!silent) {
    console.log('🚀 Checking Platform Readiness & Health Verification (M4-F06)...\n');
    console.log(`Target API Base: ${baseUrl}\n`);
  }

  const checks = [];

  // Check 1: Environment Variables
  const envOk = await checkEnvironmentConfig(silent);
  checks.push({
    name: 'Environment Configuration (No plain secrets)',
    passed: envOk,
    detail: envOk
      ? 'Essential variables present and masked'
      : 'Missing essential environment variables',
  });

  // Check 2: Health Endpoint & Database Connection
  const healthRes = await checkHealthEndpoint(baseUrl, timeoutMs, silent);
  checks.push({
    name: 'API Health Endpoint & Database Connection',
    passed: healthRes.ok,
    detail: healthRes.detail,
  });
  if (!silent) {
    if (healthRes.ok) {
      console.log(`  [PASS] API Health: ${healthRes.detail}`);
    } else {
      console.error(`  [FAIL] API Health: ${healthRes.detail}`);
    }
  }

  // Check 3: HTTP Error Envelope & Request ID Propagation
  const envelopeRes = await checkErrorEnvelopeAndRequestId(baseUrl, timeoutMs, silent);
  checks.push({
    name: 'HTTP Error Envelope & Request ID Propagation',
    passed: envelopeRes.ok,
    detail: envelopeRes.detail,
  });
  if (!silent) {
    if (envelopeRes.ok) {
      console.log(`  [PASS] Error Envelope: ${envelopeRes.detail}`);
    } else {
      console.error(`  [FAIL] Error Envelope: ${envelopeRes.detail}`);
    }
  }

  const allPassed = checks.every((c) => c.passed);

  if (!silent) {
    console.log('\n------------------------------------------------------------');
    if (allPassed) {
      console.log('✅ ALL READINESS CHECKS PASSED. Platform is fully ready for traffic.');
    } else {
      console.error('❌ READINESS CHECKS FAILED. Some components are not ready.');
    }
    console.log('------------------------------------------------------------\n');
  }

  return {
    ok: allPassed,
    checks,
    timestamp: new Date().toISOString(),
  };
}

// CLI Execution Support
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/readiness-check.mjs')) {
  runReadinessCheck()
    .then((result) => {
      process.exit(result.ok ? 0 : 1);
    })
    .catch((err) => {
      console.error('Fatal readiness error:', err);
      process.exit(1);
    });
}
