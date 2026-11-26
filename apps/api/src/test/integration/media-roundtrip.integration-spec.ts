import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import { AppModule } from '../../app.module';
import { TransformInterceptor, HttpExceptionFilter } from '../../common';
import { PrismaService } from '../../prisma/prisma.service';
import { KycStatus } from '@prisma/client';

// Enable clean BigInt JSON serialization
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

describe('Media Storage Round-Trip & HTTP Integration Suite (M4-F04)', () => {
  let app: INestApplication;
  let s3Server: http.Server;
  let s3Endpoint: string;

  // In-memory S3 storage
  const s3Store = new Map<string, { buffer: Buffer; contentType: string; etag: string }>();

  // Deterministic UUIDs
  const RENTER_ID = '00000000-0000-4000-8000-000000000003';
  const STRANGER_ID = '00000000-0000-4000-8000-000000000004';
  const DEMO_PASSWORD = 'DemoPassword123!';
  const DEMO_PASSWORD_HASH = bcrypt.hashSync(DEMO_PASSWORD, 10);

  // In-memory state store
  const state = {
    users: [
      {
        id: RENTER_ID,
        name: 'Nguyễn Văn Thuê',
        emailNormalized: 'renter1@carsharing.local',
        phone: '0903333333',
        passwordHash: DEMO_PASSWORD_HASH,
        kycStatus: KycStatus.VERIFIED,
      },
      {
        id: STRANGER_ID,
        name: 'Lê Người Lạ',
        emailNormalized: 'stranger@carsharing.local',
        phone: '0904444444',
        passwordHash: DEMO_PASSWORD_HASH,
        kycStatus: KycStatus.NONE,
      },
    ],
    refreshSessions: [] as any[],
    mediaObjects: [] as any[],
  };

  const mockPrisma: any = {
    $connect: async () => {},
    $disconnect: async () => {},
    $transaction: async (fn: any) => {
      if (typeof fn === 'function') {
        return fn(mockPrisma);
      }
      return Promise.all(fn);
    },
    user: {
      findUnique: async ({ where }: any) => {
        if (where.emailNormalized) {
          return state.users.find((u) => u.emailNormalized === where.emailNormalized) || null;
        }
        if (where.id) {
          return state.users.find((u) => u.id === where.id) || null;
        }
        return null;
      },
    },
    refreshSession: {
      create: async ({ data }: any) => {
        state.refreshSessions.push(data);
        return data;
      },
      findUnique: async ({ where }: any) => {
        return (
          state.refreshSessions.find((s) => s.refreshTokenHash === where.refreshTokenHash) || null
        );
      },
      delete: async () => {},
    },
    mediaObject: {
      create: async ({ data }: any) => {
        const item = { ...data, createdAt: new Date(), updatedAt: new Date() };
        state.mediaObjects.push(item);
        return item;
      },
      findUnique: async ({ where }: any) => {
        return state.mediaObjects.find((m) => m.id === where.id) || null;
      },
      update: async ({ where, data }: any) => {
        const idx = state.mediaObjects.findIndex((m) => m.id === where.id);
        if (idx === -1) throw new Error('Not found');
        const updated = { ...state.mediaObjects[idx], ...data, updatedAt: new Date() };
        state.mediaObjects[idx] = updated;
        return updated;
      },
    },
  };

  let renterCookie: string[];
  let renterCsrfToken: string;
  let strangerCookie: string[];
  let strangerCsrfToken: string;

  before(async () => {
    // 1. Spin up lightweight in-process S3 HTTP mock server
    s3Server = http.createServer((req, res) => {
      const url = new URL(req.url || '/', `http://${req.headers.host}`);
      const pathname = decodeURIComponent(url.pathname);
      const method = req.method?.toUpperCase();

      const parts = pathname.replace(/^\/+/, '').split('/');
      const key = parts.slice(1).join('/');

      if (method === 'PUT' && !key) {
        // CreateBucket
        res.writeHead(200, { 'Content-Type': 'application/xml' });
        res.end('<CreateBucketResult></CreateBucketResult>');
        return;
      }

      if (method === 'PUT') {
        const copySource = req.headers['x-amz-copy-source'] as string;
        if (copySource) {
          // CopyObject
          const srcKey = decodeURIComponent(copySource).replace(/^(\/)?car-sharing-private\//, '');
          const src = s3Store.get(srcKey);
          if (!src) {
            res.writeHead(404).end();
            return;
          }
          s3Store.set(key, src);
          res.writeHead(200, { 'Content-Type': 'application/xml' });
          res.end(
            `<CopyObjectResult><ETag>"${src.etag}"</ETag><LastModified>${new Date().toISOString()}</LastModified></CopyObjectResult>`,
          );
          return;
        }

        // PutObject
        const chunks: Buffer[] = [];
        req.on('data', (chunk) => chunks.push(chunk));
        req.on('end', () => {
          const buffer = Buffer.concat(chunks);
          const etag = crypto.createHash('md5').update(buffer).digest('hex');
          s3Store.set(key, {
            buffer,
            contentType: (req.headers['content-type'] as string) || 'application/octet-stream',
            etag,
          });
          res.writeHead(200, {
            ETag: `"${etag}"`,
          });
          res.end();
        });
        return;
      }

      if (method === 'HEAD') {
        const item = s3Store.get(key);
        if (!item) {
          res.writeHead(404).end();
          return;
        }
        res.writeHead(200, {
          'Content-Type': item.contentType,
          'Content-Length': String(item.buffer.length),
          ETag: `"${item.etag}"`,
        });
        res.end();
        return;
      }

      if (method === 'GET') {
        const item = s3Store.get(key);
        if (!item) {
          res.writeHead(404).end();
          return;
        }
        res.writeHead(200, {
          'Content-Type': item.contentType,
          'Content-Length': String(item.buffer.length),
          ETag: `"${item.etag}"`,
        });
        res.end(item.buffer);
        return;
      }

      if (method === 'DELETE') {
        s3Store.delete(key);
        res.writeHead(204).end();
        return;
      }

      res.writeHead(405).end();
    });

    await new Promise<void>((resolve) => s3Server.listen(0, '127.0.0.1', resolve));
    const address = s3Server.address() as any;
    s3Endpoint = `http://127.0.0.1:${address.port}`;
    process.env.S3_ENDPOINT = s3Endpoint;
    process.env.S3_BUCKET_PRIVATE = 'car-sharing-private';
    process.env.S3_REGION = 'us-east-1';
    process.env.S3_ACCESS_KEY = 'test-key';
    process.env.S3_SECRET_KEY = 'test-secret';

    // 2. Initialize NestJS Test Application
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(ConfigService)
      .useValue({
        get: (key: string) => {
          if (key === 'S3_ENDPOINT') return s3Endpoint;
          if (key === 'S3_BUCKET_PRIVATE' || key === 'S3_BUCKET') return 'car-sharing-private';
          if (key === 'S3_REGION') return 'us-east-1';
          if (key === 'S3_ACCESS_KEY' || key === 'S3_ACCESS_KEY_ID') return 'test';
          if (key === 'S3_SECRET_KEY' || key === 'S3_SECRET_ACCESS_KEY') return 'test';
          if (key === 'JWT_ACCESS_SECRET') return 'carsharing_access_jwt_secret_dev_local_2026';
          if (key === 'JWT_REFRESH_SECRET') return 'carsharing_refresh_jwt_secret_dev_local_2026';
          return process.env[key];
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());

    await app.init();

    // 3. Authenticate Renter
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken;
    const rawInitialCookie = csrfRes.headers['set-cookie'];
    const initialCookie = Array.isArray(rawInitialCookie)
      ? rawInitialCookie
      : rawInitialCookie
        ? [rawInitialCookie]
        : [];

    const renterLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Cookie', initialCookie)
      .set('x-csrf-token', csrfToken)
      .send({ email: 'renter1@carsharing.local', password: DEMO_PASSWORD });

    const rawRenterCookie = renterLoginRes.headers['set-cookie'];
    renterCookie = Array.isArray(rawRenterCookie)
      ? rawRenterCookie
      : rawRenterCookie
        ? [rawRenterCookie]
        : [];
    renterCsrfToken = renterLoginRes.body.data.csrfToken || csrfToken;

    // 4. Authenticate Stranger
    const strangerLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Cookie', initialCookie)
      .set('x-csrf-token', csrfToken)
      .send({ email: 'stranger@carsharing.local', password: DEMO_PASSWORD });

    const rawStrangerCookie = strangerLoginRes.headers['set-cookie'];
    strangerCookie = Array.isArray(rawStrangerCookie)
      ? rawStrangerCookie
      : rawStrangerCookie
        ? [rawStrangerCookie]
        : [];
    strangerCsrfToken = strangerLoginRes.body.data.csrfToken || csrfToken;
  });

  after(async () => {
    if (app) await app.close();
    if (s3Server) s3Server.close();
  });

  describe('Scenario: Media round-trip for Vehicle Photo (Issue #23 AC)', () => {
    let vehicleMediaId: string;
    let vehicleUploadUrl: string;
    let originalImageBytes: Buffer;
    let originalSha256: string;

    it('Step 1: Authenticated renter creates upload intent for VEHICLE_PHOTO', async () => {
      // 2048 bytes of pseudo-random binary image payload
      originalImageBytes = crypto.randomBytes(2048);
      originalSha256 = crypto.createHash('sha256').update(originalImageBytes).digest('hex');

      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken)
        .send({
          purpose: 'VEHICLE_PHOTO',
          mimeType: 'image/jpeg',
          sizeBytes: 2048,
        });

      assert.strictEqual(res.status, 201);
      assert.ok(res.body.data?.mediaId);
      assert.ok(res.body.data?.uploadUrl);
      assert.strictEqual(res.body.data?.headers?.['Content-Type'], 'image/jpeg');

      vehicleMediaId = res.body.data.mediaId;
      vehicleUploadUrl = res.body.data.uploadUrl;
    });

    it('Step 2: Client uploads image bytes to S3/MinIO presigned PUT URL via HTTP', async () => {
      const putRes = await fetch(vehicleUploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'image/jpeg',
        },
        body: originalImageBytes,
      });

      assert.strictEqual(putRes.status, 200, 'Presigned PUT upload to storage must succeed');
    });

    it('Step 3: Client verifies media; backend confirms upload and transitions state to VERIFIED', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/media/${vehicleMediaId}/verify`)
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.id, vehicleMediaId);
      assert.strictEqual(res.body.data.state, 'VERIFIED');
      assert.strictEqual(res.body.data.sizeBytes, 2048);

      const targetMedia = state.mediaObjects.find((m) => m.id === vehicleMediaId);
      assert.ok(targetMedia?.checksum);
      assert.strictEqual(targetMedia.state, 'VERIFIED');
    });

    it('Step 4: Client requests presigned read URL for verified media', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/media/${vehicleMediaId}/read-url`)
        .set('Cookie', renterCookie);

      assert.strictEqual(res.status, 200);
      assert.ok(res.body.data.url, 'Read URL must be returned');

      const readUrl = res.body.data.url;

      // Step 5: Read back the image bytes via HTTP GET and verify byte-for-byte fidelity
      const getRes = await fetch(readUrl);
      assert.strictEqual(getRes.status, 200, 'HTTP GET from read URL must succeed');
      assert.strictEqual(getRes.headers.get('content-type'), 'image/jpeg');

      const downloadedBuffer = Buffer.from(await getRes.arrayBuffer());
      const downloadedSha256 = crypto.createHash('sha256').update(downloadedBuffer).digest('hex');

      assert.strictEqual(downloadedBuffer.length, 2048, 'Downloaded length must equal 2048 bytes');
      assert.strictEqual(
        downloadedSha256,
        originalSha256,
        'SHA-256 checksum of downloaded bytes must match original',
      );
      assert.deepStrictEqual(
        downloadedBuffer,
        originalImageBytes,
        'Downloaded bytes must match original uploaded bytes byte-for-byte',
      );
    });

    it('Step 5: Media stream endpoint streams verified media with correct content-type and matching bytes', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/media/finalized/vehicle_photo/${vehicleMediaId}.jpg`)
        .buffer(true)
        .parse((res, callback) => {
          res.setEncoding('binary');
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => callback(null, Buffer.from(data, 'binary')));
        });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers['content-type'], 'image/jpeg');
      assert.strictEqual(res.body.length, 2048);
      assert.deepStrictEqual(
        res.body,
        originalImageBytes,
        'Streamed file bytes must match original bytes byte-for-byte',
      );
    });
  });

  describe('Scenario: Sensitive Identity Document Access Control & PII Protection', () => {
    let kycMediaId: string;
    let kycUploadUrl: string;
    const licenseBytes = crypto.randomBytes(1024);

    it('Renter uploads sensitive IDENTITY_DOCUMENT (Driver License)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken)
        .send({
          purpose: 'IDENTITY_DOCUMENT',
          mimeType: 'image/png',
          sizeBytes: 1024,
        });

      assert.strictEqual(res.status, 201);
      kycMediaId = res.body.data.mediaId;
      kycUploadUrl = res.body.data.uploadUrl;

      // Upload binary payload
      const putRes = await fetch(kycUploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/png' },
        body: licenseBytes,
      });
      assert.strictEqual(putRes.status, 200);

      // Verify
      const verifyRes = await request(app.getHttpServer())
        .post(`/api/v1/media/${kycMediaId}/verify`)
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken);
      assert.strictEqual(verifyRes.status, 200);
      assert.strictEqual(verifyRes.body.data.state, 'VERIFIED');
    });

    it('Renter (owner) can successfully get read URL for own identity document', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/media/${kycMediaId}/read-url`)
        .set('Cookie', renterCookie);

      assert.strictEqual(res.status, 200);
      assert.ok(res.body.data.url);
    });

    it('Stranger cannot access Renter identity document (403 Forbidden)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/media/${kycMediaId}/read-url`)
        .set('Cookie', strangerCookie);

      assert.strictEqual(res.status, 403);
      assert.match(
        JSON.stringify(res.body.error || {}),
        /không có quyền truy cập tài liệu định danh/i,
      );
    });

    it('Anonymous user cannot access identity document (403 Forbidden)', async () => {
      const res = await request(app.getHttpServer()).get(`/api/v1/media/${kycMediaId}/read-url`);

      assert.strictEqual(res.status, 403);
    });
  });

  describe('Scenario: Negative Validation, Tampering & Access Boundaries', () => {
    it('Rejects upload intent for unauthenticated request (401 Unauthorized)', async () => {
      const res = await request(app.getHttpServer()).post('/api/v1/media/upload-intents').send({
        purpose: 'VEHICLE_PHOTO',
        mimeType: 'image/jpeg',
        sizeBytes: 1024,
      });

      assert.strictEqual(res.status, 401);
    });

    it('Rejects upload intent with invalid CSRF token (403 Forbidden)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', 'invalid-tampered-csrf')
        .send({
          purpose: 'VEHICLE_PHOTO',
          mimeType: 'image/jpeg',
          sizeBytes: 1024,
        });

      assert.strictEqual(res.status, 403);
    });

    it('Rejects disallowed MIME type e.g. text/plain or executable (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken)
        .send({
          purpose: 'VEHICLE_PHOTO',
          mimeType: 'application/x-sh',
          sizeBytes: 1024,
        });

      assert.strictEqual(res.status, 400);
      assert.match(JSON.stringify(res.body.error || {}), /chỉ chấp nhận định dạng ảnh/i);
    });

    it('Rejects file size exceeding 5 MiB (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken)
        .send({
          purpose: 'VEHICLE_PHOTO',
          mimeType: 'image/jpeg',
          sizeBytes: 6 * 1024 * 1024, // 6 MiB > 5 MiB
        });

      assert.strictEqual(res.status, 400);
      assert.match(JSON.stringify(res.body.error || {}), /không được vượt quá 5 MiB/i);
    });

    it('Rejects file size <= 0 bytes (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken)
        .send({
          purpose: 'VEHICLE_PHOTO',
          mimeType: 'image/jpeg',
          sizeBytes: 0,
        });

      assert.strictEqual(res.status, 400);
      assert.match(JSON.stringify(res.body.error || {}), /phải lớn hơn 0/i);
    });

    it('Rejects verification of un-uploaded file in storage (400 Bad Request)', async () => {
      // Create intent without uploading bytes
      const intentRes = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken)
        .send({
          purpose: 'VEHICLE_PHOTO',
          mimeType: 'image/jpeg',
          sizeBytes: 1024,
        });
      const unuploadedId = intentRes.body.data.mediaId;

      const verifyRes = await request(app.getHttpServer())
        .post(`/api/v1/media/${unuploadedId}/verify`)
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken);

      assert.strictEqual(verifyRes.status, 400);
      assert.match(
        JSON.stringify(verifyRes.body.error || {}),
        /file chưa được tải lên storage thành công/i,
      );
    });

    it('Rejects stranger verifying another user media (403 Forbidden)', async () => {
      const intentRes = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken)
        .send({
          purpose: 'VEHICLE_PHOTO',
          mimeType: 'image/jpeg',
          sizeBytes: 1024,
        });
      const renterMediaId = intentRes.body.data.mediaId;

      const verifyRes = await request(app.getHttpServer())
        .post(`/api/v1/media/${renterMediaId}/verify`)
        .set('Cookie', strangerCookie)
        .set('x-csrf-token', strangerCsrfToken);

      assert.strictEqual(verifyRes.status, 403);
      assert.match(
        JSON.stringify(verifyRes.body.error || {}),
        /bạn không có quyền xác thực media này/i,
      );
    });

    it('Rejects read URL for unverified media in STAGING state (400 Bad Request)', async () => {
      const intentRes = await request(app.getHttpServer())
        .post('/api/v1/media/upload-intents')
        .set('Cookie', renterCookie)
        .set('x-csrf-token', renterCsrfToken)
        .send({
          purpose: 'VEHICLE_PHOTO',
          mimeType: 'image/jpeg',
          sizeBytes: 1024,
        });
      const stagingMediaId = intentRes.body.data.mediaId;

      const readRes = await request(app.getHttpServer())
        .get(`/api/v1/media/${stagingMediaId}/read-url`)
        .set('Cookie', renterCookie);

      assert.strictEqual(readRes.status, 400);
      assert.match(JSON.stringify(readRes.body.error || {}), /chưa hoàn tất xác minh/i);
    });

    it('Rejects invalid UUID format for media ID (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/media/not-a-valid-uuid/read-url')
        .set('Cookie', renterCookie);

      assert.strictEqual(res.status, 400);
    });

    it('Returns 404 Not Found for non-existent media UUID', async () => {
      const randomId = crypto.randomUUID();
      const res = await request(app.getHttpServer())
        .get(`/api/v1/media/${randomId}/read-url`)
        .set('Cookie', renterCookie);

      assert.strictEqual(res.status, 404);
    });

    it('Blocks direct streaming of sensitive IDENTITY_DOCUMENT (403 Forbidden)', async () => {
      const res = await request(app.getHttpServer()).get(
        '/api/v1/media/finalized/IDENTITY_DOCUMENT/license.png',
      );

      assert.strictEqual(res.status, 403);
      assert.match(
        JSON.stringify(res.body.error || {}),
        /tài liệu định danh không được phép truy cập công khai/i,
      );
    });

    it('Blocks invalid filename or format in streaming endpoint (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer()).get(
        '/api/v1/media/finalized/vehicle_photo/invalid*name?.exe',
      );

      assert.strictEqual(res.status, 400);
      assert.match(JSON.stringify(res.body.error || {}), /tên file không hợp lệ/i);
    });
  });
});
