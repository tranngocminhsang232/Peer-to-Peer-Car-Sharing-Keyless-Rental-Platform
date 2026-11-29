import 'reflect-metadata';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';
import cookieParser from 'cookie-parser';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

// Nạp các module đã build từ dist
const appModulePath = path.resolve(__dirname, '../dist/app.module.js');
const commonPath = path.resolve(__dirname, '../dist/common/index.js');
const { AppModule } = require(appModulePath);
const { HttpExceptionFilter, TransformInterceptor } = require(commonPath);

const server = express();
let isReady = false;

async function bootstrapServer() {
  server.use(cookieParser());
  server.set('trust proxy', 1);

  const app = await NestFactory.create(AppModule, new ExpressAdapter(server));

  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());

  const corsOrigin =
    process.env.CORS_ORIGIN || 'http://localhost:3000,https://cnpm-seven.vercel.app';
  const allowedOrigins = corsOrigin.includes(',')
    ? corsOrigin.split(',').map((o) => o.trim())
    : corsOrigin;
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Car Sharing Platform API')
    .setDescription('Nền tảng chia sẻ xe tự lái (Car Sharing MVP) - API Contract v1.1')
    .setVersion('1.0')
    .addTag('Health', 'Kiểm tra trạng thái liveness & readiness của hệ thống')
    .addTag('Vehicles', 'Tìm kiếm xe và danh mục tùy chọn công khai')
    .addTag('Auth', 'Xác thực, phân quyền và quản lý phiên người dùng')
    .addTag('Users', 'Hồ sơ người dùng và xác thực giấy phép lái xe (KYC)')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/v1/docs', app, document, {
    customCssUrl: 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui.min.css',
    customJs: [
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui-bundle.js',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui-standalone-preset.js',
    ],
    customSiteTitle: 'Car Sharing Platform API Docs',
    jsonDocumentUrl: 'api/v1/docs-json',
  });

  await app.init();
  isReady = true;
}

export default async function handler(req, res) {
  try {
    // Khôi phục URL gốc nếu Vercel rewrite thành /api
    const matchedPath = req.headers['x-matched-path'];
    if (matchedPath && req.url === '/api') {
      req.url = matchedPath;
    }

    // Xử lý trực tiếp trang chủ / để 100% không bao giờ bị Cannot GET / và không bị lặp redirect
    const pathOnly = (req.url || '').split('?')[0];
    if (pathOnly === '/' || pathOnly === '' || pathOnly === '/api') {
      if (req.headers.accept && req.headers.accept.includes('application/json')) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            status: 'UP',
            name: 'Car Sharing & Keyless Rental Platform API',
            version: '1.0.0',
            endpoints: {
              docs: '/api/v1/docs',
              docsJson: '/api/v1/docs-json',
              health: '/api/v1/health',
            },
          }),
        );
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Car Sharing Platform API - Đề tài 18</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      background: linear-gradient(135deg, #090d16 0%, #0f172a 50%, #1e1b4b 100%);
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      background: rgba(30, 41, 59, 0.75);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 24px;
      padding: 40px;
      max-width: 620px;
      width: 100%;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 40px rgba(59, 130, 246, 0.15);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #34d399;
      font-size: 13px;
      font-weight: 700;
      padding: 6px 14px;
      border-radius: 999px;
      margin-bottom: 20px;
    }
    .badge-dot {
      width: 8px;
      height: 8px;
      background: #10b981;
      border-radius: 50%;
      box-shadow: 0 0 10px #10b981;
    }
    h1 {
      font-size: 26px;
      font-weight: 800;
      color: #ffffff;
      margin-bottom: 10px;
      letter-spacing: -0.02em;
    }
    p.desc {
      font-size: 15px;
      color: #94a3b8;
      line-height: 1.6;
      margin-bottom: 28px;
    }
    .btn-group {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-bottom: 28px;
    }
    .btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      border-radius: 14px;
      font-size: 15px;
      font-weight: 700;
      text-decoration: none;
      transition: all 0.2s ease;
    }
    .btn-primary {
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.4);
    }
    .btn-primary:hover {
      background: linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%);
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(37, 99, 235, 0.6);
    }
    .btn-secondary {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #e2e8f0;
    }
    .btn-secondary:hover {
      background: rgba(255, 255, 255, 0.1);
      transform: translateY(-2px);
      color: #ffffff;
    }
    .footer-info {
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      padding-top: 18px;
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">
      <div class="badge-dot"></div>
      API ONLINE • v1.0.0
    </div>
    <h1>🚗 Car Sharing & Keyless Rental API</h1>
    <p class="desc">Cổng giao tiếp RESTful API Backend chính thức cho Đề tài 18 (Course 502045) — Công nghệ Phần mềm. Cơ sở dữ liệu và các vi dịch vụ đang vận hành ổn định.</p>
    <div class="btn-group">
      <a class="btn btn-primary" href="/api/v1/docs">
        <span>📘 Mở Swagger API Documentation</span>
        <span>→</span>
      </a>
      <a class="btn btn-secondary" href="/api/v1/health">
        <span>🩺 Kiểm tra trạng thái Health Check</span>
        <span>UP 🟢</span>
      </a>
    </div>
    <div class="footer-info">
      <span>Đề tài 18 • ĐH Quốc Tế</span>
      <span>PostgreSQL • NestJS • Vercel</span>
    </div>
  </div>
</body>
</html>`);
      return;
    }

    if (!isReady) {
      await bootstrapServer();
    }

    return new Promise((resolve, reject) => {
      res.on('finish', resolve);
      res.on('close', resolve);
      res.on('error', reject);
      server(req, res);
    });
  } catch (err) {
    console.error('SERVERLESS_INVOCATION_ERROR:', err);
    res.status(500).json({
      success: false,
      error: 'SERVERLESS_INVOCATION_ERROR',
      message: 'Lỗi xử lý serverless, vui lòng thử lại sau',
    });
  }
}
