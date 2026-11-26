import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from '../../app.module';
import { TransformInterceptor, HttpExceptionFilter } from '../../common';
import { PrismaService } from '../../prisma/prisma.service';
// @ts-expect-error import external mjs tool
import { runReadinessCheck } from '../../../../../tools/readiness-check.mjs';

describe('Feature: CI, readiness và kiểm chứng nền tảng (M4-F06)', () => {
  let app: INestApplication;
  let serverPort: number;
  let dbHealthy = true;

  const mockPrisma = {
    $queryRaw: async () => {
      if (!dbHealthy) {
        throw new Error('Connection to database refused or terminated (57P01)');
      }
      return [{ 1: 1 }];
    },
    // Mock user model to avoid startup dependency issues
    user: {
      findUnique: async () => null,
      findFirst: async () => null,
    },
  };

  before(async () => {
    // Set minimal test environment
    process.env.DATABASE_URL =
      process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/testdb';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-minimum-32-chars-long';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());

    // Start ephemeral server
    await app.listen(0);
    const server = app.getHttpServer();
    const address = server.address();
    serverPort = typeof address === 'object' && address ? address.port : 4000;
  });

  after(async () => {
    if (app) {
      await app.close();
    }
  });

  // ===========================================================================
  // SCENARIO 1: CI kiểm tra thay đổi & Request Tracing / Error Envelope
  // ===========================================================================
  describe('Scenario: Tracing Request ID và chuẩn hóa Error Envelope', () => {
    it('1. gắn Request ID mới khi client không truyền header x-request-id', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health');

      assert.equal(res.status, 200);
      assert.ok(res.headers['x-request-id'], 'Header X-Request-Id must be present');
      assert.equal(res.body.data.status, 'UP');
      assert.equal(res.body.data.services.database, 'UP');
    });

    it('2. bảo lưu chính xác Request ID do client gửi lên qua header x-request-id', async () => {
      const customId = 'client-trace-req-8888-abcd';
      const res = await request(app.getHttpServer())
        .get('/api/v1/health')
        .set('x-request-id', customId);

      assert.equal(res.status, 200);
      assert.equal(res.headers['x-request-id'], customId);
    });

    it('3. chuẩn hóa cấu trúc lỗi theo Error Envelope { error, requestId } khi route không tồn tại (404)', async () => {
      const customId = 'client-probe-404-xyz';
      const res = await request(app.getHttpServer())
        .get('/api/v1/non-existent-endpoint-probe')
        .set('x-request-id', customId);

      assert.equal(res.status, 404);
      assert.ok(res.body.error, 'Error envelope must have error key');
      assert.equal(res.body.error.code, 'NOT_FOUND');
      assert.equal(res.body.requestId, customId);
    });
  });

  // ===========================================================================
  // SCENARIO 2: Database chưa sẵn sàng (HTTP 503 Service Unavailable)
  // ===========================================================================
  describe('Scenario: Database chưa sẵn sàng', () => {
    it('4. trả về 503 SERVICE_UNAVAILABLE và mã lỗi contract khi database ngắt kết nối', async () => {
      // Giả lập trạng thái Database bị ngắt kết nối
      dbHealthy = false;

      const clientTraceId = 'trace-db-down-001';
      const res = await request(app.getHttpServer())
        .get('/api/v1/health')
        .set('x-request-id', clientTraceId);

      // Reset lại trạng thái để không ảnh hưởng test sau
      dbHealthy = true;

      assert.equal(res.status, 503, 'Must return HTTP 503 when DB is unavailable');
      assert.equal(res.headers['x-request-id'], clientTraceId);

      // Kiểm tra error envelope theo contract
      assert.ok(res.body.error, 'Response must contain standard error envelope');
      assert.equal(res.body.error.code, 'DATABASE_UNAVAILABLE');
      assert.deepEqual(res.body.error.details, { database: 'DOWN' });
      assert.equal(res.body.requestId, clientTraceId);
      assert.ok(
        res.body.error.message.includes('Database'),
        'Message must describe database issue',
      );
    });
  });

  // ===========================================================================
  // SCENARIO 3: Readiness thành công & thất bại với công cụ readiness-check
  // ===========================================================================
  describe('Scenario: Readiness thành công và kiểm soát điều kiện cấu hình', () => {
    it('5. công cụ readiness báo thành công khi API, database và cấu hình đều đạt', async () => {
      dbHealthy = true;
      const baseUrl = `http://127.0.0.1:${serverPort}`;

      const result = await runReadinessCheck({
        apiBaseUrl: baseUrl,
        timeoutMs: 5000,
        silent: true,
      });

      assert.equal(result.ok, true, 'Readiness tool must report OK');
      assert.equal(result.checks.length, 3, 'Must perform 3 distinct checks');

      const envCheck = result.checks.find((c: any) => c.name.includes('Environment'));
      assert.ok(envCheck?.passed, 'Environment configuration check must pass');

      const healthCheck = result.checks.find((c: any) => c.name.includes('Health'));
      assert.ok(healthCheck?.passed, 'Health check must pass');
      assert.ok(healthCheck?.detail?.includes('UP'));

      const envelopeCheck = result.checks.find((c: any) => c.name.includes('Envelope'));
      assert.ok(envelopeCheck?.passed, 'Error envelope check must pass');
    });

    it('6. công cụ readiness báo thất bại khi database gặp sự cố', async () => {
      dbHealthy = false;
      const baseUrl = `http://127.0.0.1:${serverPort}`;

      const result = await runReadinessCheck({
        apiBaseUrl: baseUrl,
        timeoutMs: 5000,
        silent: true,
      });

      dbHealthy = true;

      assert.equal(result.ok, false, 'Readiness tool must report failure when DB is down');

      const healthCheck = result.checks.find((c: any) => c.name.includes('Health'));
      assert.equal(healthCheck?.passed, false, 'Health check must fail when DB is down');
    });

    it('7. công cụ readiness không để lộ giá trị secret thô trong kết quả kiểm tra', async () => {
      const baseUrl = `http://127.0.0.1:${serverPort}`;

      const result = await runReadinessCheck({
        apiBaseUrl: baseUrl,
        timeoutMs: 5000,
        silent: true,
      });

      const serialized = JSON.stringify(result);
      // Đảm bảo không in JWT_SECRET hoặc DATABASE_URL nguyên văn
      assert.ok(!serialized.includes(process.env.JWT_SECRET!));
      assert.ok(!serialized.includes('test-jwt-secret-minimum-32-chars-long'));
    });
  });
});
