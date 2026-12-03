import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import * as jwt from 'jsonwebtoken';
import { GoogleOidcService } from './google-oidc.service';

const key = 'unit-test-only-oauth-context-key';
function service(extra = {}) {
  return new GoogleOidcService(
    new ConfigService({
      JWT_ACCESS_SECRET: key,
      GOOGLE_CLIENT_ID: 'test.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'unit-test-secret',
      GOOGLE_CALLBACK_URL: 'http://localhost:3000/api/v1/auth/google/callback',
      ...extra,
    }),
  );
}

test('Google login fails closed with missing or placeholder configuration', async () => {
  await assert.rejects(service({ JWT_ACCESS_SECRET: 'short' }).begin());
  await assert.rejects(
    service({ JWT_ACCESS_SECRET: 'carsharing_access_jwt_secret_dev_local_2026' }).begin(),
  );
  await assert.rejects(service({ GOOGLE_CLIENT_ID: '' }).begin());
  await assert.rejects(service({ GOOGLE_CLIENT_SECRET: 'placeholder-value' }).begin());
  await assert.rejects(service({ GOOGLE_CALLBACK_URL: 'http://example.com/callback' }).begin());
});

test('authorization requests have unique state, nonce and S256 PKCE', async () => {
  const s = service();
  const first = await s.begin();
  const second = await s.begin();
  const url = new URL(first.url);
  const context = jwt.verify(first.cookie, key) as jwt.JwtPayload;
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('state'), context.state);
  assert.equal(url.searchParams.get('nonce'), context.nonce);
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(url.searchParams.get('code_challenge'));
  assert.notEqual(first.cookie, second.cookie);
  assert.equal(context.exp! - context.iat!, 600);
});

test('callback validates context before network and rejects mock/forged/expired requests', async () => {
  const s = service();
  const login = await s.begin();
  const payload = jwt.decode(login.cookie) as jwt.JwtPayload;
  await assert.rejects(s.complete('mock_google_code_seed_owner', 'mock', undefined));
  await assert.rejects(s.complete('code', 'wrong-state', login.cookie));
  await assert.rejects(s.complete('code', payload.state, login.cookie + 'x'));
  await assert.rejects(
    s.complete(
      'code',
      payload.state,
      jwt.sign({ state: payload.state }, key, {
        expiresIn: -1,
        audience: 'google-login',
        issuer: 'carshare',
      }),
    ),
  );
  await assert.rejects(s.complete('code', payload.state, login.cookie, 'access_denied'));
});

test('only verified identity with matching nonce reaches application login', async () => {
  const s = service();
  const login = await s.begin();
  const context = jwt.decode(login.cookie) as jwt.JwtPayload;
  let payload = {
    sub: 'google-subject',
    email: 'person@example.test',
    email_verified: true,
    nonce: context.nonce,
    name: 'Test user',
  };
  const exchange = mock.method(
    OAuth2Client.prototype,
    'getToken',
    async (options: { code: string; codeVerifier: string }) => {
      assert.equal(options.code, 'real-code');
      assert.equal(options.codeVerifier, context.verifier);
      return { tokens: { id_token: 'provider-token' } };
    },
  );
  const verify = mock.method(
    OAuth2Client.prototype,
    'verifyIdToken',
    async (options: { audience: string }) => {
      assert.equal(options.audience, 'test.apps.googleusercontent.com');
      return { getPayload: () => payload };
    },
  );
  try {
    assert.deepEqual(await s.complete('real-code', context.state, login.cookie), {
      subject: 'google-subject',
      email: payload.email,
      name: payload.name,
    });
    payload = { ...payload, nonce: 'wrong' };
    await assert.rejects(s.complete('real-code', context.state, login.cookie));
    payload = { ...payload, nonce: context.nonce, email_verified: false };
    await assert.rejects(s.complete('real-code', context.state, login.cookie));
    verify.mock.mockImplementation(async () => {
      throw new Error('bad signature or expired ID token');
    });
    await assert.rejects(s.complete('real-code', context.state, login.cookie));
    exchange.mock.mockImplementation(async () => {
      throw new Error('invalid_grant');
    });
    await assert.rejects(s.complete('real-code', context.state, login.cookie));
  } finally {
    exchange.mock.restore();
    verify.mock.restore();
  }
});
