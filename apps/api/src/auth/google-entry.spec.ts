import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleOidcService } from './google-oidc.service';

test('Google JSON entry sets login cookie and returns provider URL; legacy redirect stays compatible', async () => {
  const module = await Test.createTestingModule({
    controllers: [AuthController],
    providers: [
      GoogleOidcService,
      { provide: AuthService, useValue: {} },
      {
        provide: ConfigService,
        useValue: new ConfigService({
          JWT_ACCESS_SECRET: 'test-only-entry-secret-at-least-32-chars',
          GOOGLE_CLIENT_ID: 'unit-test.apps.googleusercontent.com',
          GOOGLE_CLIENT_SECRET: 'unit-test-secret',
          GOOGLE_CALLBACK_URL: 'http://localhost:3000/api/v1/auth/google/callback',
        }),
      },
    ],
  }).compile();
  const app = module.createNestApplication();
  try {
    await app.init();
    const response = await request(app.getHttpServer()).get('/auth/google?format=json').expect(200);
    assert.equal(new URL(response.body.data.url).origin, 'https://accounts.google.com');
    assert.ok(
      (response.headers['set-cookie'] as unknown as string[]).some(
        (cookie) => cookie.startsWith('google_login=') && cookie.includes('HttpOnly'),
      ),
    );
    assert.equal(response.headers['cache-control'], 'no-store');
    const redirect = await request(app.getHttpServer()).get('/auth/google').expect(302);
    assert.equal(new URL(redirect.headers.location!).origin, 'https://accounts.google.com');
  } finally {
    await app.close();
  }
});
