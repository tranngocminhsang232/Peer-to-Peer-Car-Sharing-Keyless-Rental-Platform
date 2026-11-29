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

// Middleware chặn ngay ở tầng Express để đảm bảo không bao giờ bị Cannot GET /
server.use((req, res, next) => {
  const p = (req.path || req.url || '').split('?')[0].replace(/\/+$/, '') || '/';
  if (p === '/' || p === '/api') {
    if (req.headers.accept && req.headers.accept.includes('application/json')) {
      return res.json({
        status: 'UP',
        name: 'Car Sharing & Keyless Rental Platform API',
        version: '1.0.0',
        docs: '/api/v1/docs',
        health: '/api/v1/health',
      });
    }
    return res.redirect('/api/v1/docs');
  }
  next();
});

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

    // Điều hướng trang chủ sang trang tài liệu Swagger
    const p = (req.url || '').split('?')[0].replace(/\/+$/, '') || '/';
    if (p === '/' || p === '/api') {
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
