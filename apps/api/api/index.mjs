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

// Hỗ trợ serialize BigInt sang Number an toàn cho JSON responses
BigInt.prototype.toJSON = function () {
  return Number(this);
};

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
let swaggerJsonDoc = null;

// Trang HTML Swagger UI chuẩn dùng CDN Cloudflare (hoạt động 100% trên Vercel Serverless không bị lỗi 404 file tĩnh)
const swaggerHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Car Sharing Platform API - Swagger Documentation</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui.min.css" />
  <style>
    body { margin: 0; background: #fafafa; font-family: sans-serif; }
    .swagger-ui .topbar { background-color: #0f172a; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui-bundle.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui-standalone-preset.js"></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/api/v1/docs-json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        layout: "StandaloneLayout"
      });
    };
  </script>
</body>
</html>`;

async function bootstrapServer() {
  server.use(cookieParser());
  server.set('trust proxy', 1);

  const app = await NestFactory.create(AppModule, new ExpressAdapter(server));

  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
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

  swaggerJsonDoc = SwaggerModule.createDocument(app, swaggerConfig);

  // Phục vụ OpenAPI JSON spec
  server.get('/api/v1/docs-json', (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.send(swaggerJsonDoc);
  });

  // Phục vụ Swagger UI HTML qua CDN
  server.get(['/api/v1/docs', '/api/v1/docs/'], (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(swaggerHtml);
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

    // Loại bỏ query parameter do Vercel rewrite tự động chèn vào (như match=...)
    if (req.url && (req.url.includes('match=') || req.url.includes('0='))) {
      req.url = req.url
        .replace(/([?&])match=[^&]*&?/g, '$1')
        .replace(/([?&])0=[^&]*&?/g, '$1')
        .replace(/[?&]$/, '');
    }

    const pathOnly = (req.url || '').split('?')[0].replace(/\/+$/, '') || '/';

    // Trang chủ /: Tự động chuyển hướng sang /api/v1/docs
    if (pathOnly === '/' || pathOnly === '' || pathOnly === '/api') {
      if (req.headers.accept && req.headers.accept.includes('application/json')) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            status: 'UP',
            name: 'Car Sharing & Keyless Rental Platform API',
            version: '1.0.0',
            docs: '/api/v1/docs',
            health: '/api/v1/health',
          }),
        );
        return;
      }
      res.writeHead(302, { Location: '/api/v1/docs' });
      res.end();
      return;
    }

    // Trang Swagger Documentation: Trả về trực tiếp giao diện Swagger UI dùng CDN
    if (pathOnly === '/api/v1/docs') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(swaggerHtml);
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
