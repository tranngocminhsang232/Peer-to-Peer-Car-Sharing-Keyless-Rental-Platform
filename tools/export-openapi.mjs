import { createRequire } from 'node:module';
import * as path from 'node:path';
import * as fs from 'node:fs';
import { stringifyYaml } from '@redocly/openapi-core';

const require = createRequire(import.meta.url);

async function run() {
  const { NestFactory } = require('../apps/api/node_modules/@nestjs/core');
  const { SwaggerModule, DocumentBuilder } = require('../apps/api/node_modules/@nestjs/swagger');

  // export:openapi compiles tsconfig.json, which emits dist/src (including tests).
  // Never prefer a stale Nest build left under dist/ from an older revision.
  const appModulePath = path.resolve('apps/api/dist/src/app.module.js');

  const { AppModule } = require(appModulePath);
  const { toOpenApi31 } = require(path.join(path.dirname(appModulePath), 'common/openapi31.js'));

  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');

  const config = new DocumentBuilder()
    .setOpenAPIVersion('3.1.0')
    .addCookieAuth('access_token', { type: 'apiKey', in: 'cookie' }, 'cookie')
    .addCookieAuth('access_token', { type: 'apiKey', in: 'cookie' }, 'access_token')
    .addBearerAuth()
    .setTitle('Car Sharing Platform API')
    .setDescription('Nền tảng chia sẻ xe tự lái (Car Sharing MVP) - API Contract v1.1')
    .setVersion('1.0')
    .addTag('Health', 'Kiểm tra trạng thái liveness & readiness của hệ thống')
    .addTag('Vehicles', 'Tìm kiếm xe và danh mục tùy chọn công khai')
    .addTag('Auth', 'Xác thực, phân quyền và quản lý phiên người dùng')
    .addTag('Users', 'Hồ sơ người dùng và xác thực giấy phép lái xe (KYC)')
    .addTag('Pricing', 'Động cơ tính toán biểu phí thuê xe')
    .addTag('Promotions', 'Quản lý và áp dụng mã khuyến mãi')
    .addTag('Bookings', 'Quản lý yêu cầu đặt xe, duyệt, từ chối và vòng đời chuyến đi')
    .addTag('Payments', 'Cổng thanh toán sandbox, ký số HMAC-SHA512 và ký quỹ chuyến đi')
    .addTag('Inspections', 'Quy trình kiểm tra xe, biên bản bàn giao 4 góc xe và công tơ mét')
    .addTag('Keyless', 'Điều khiển khóa ảo Keyless từ xa qua kết nối viễn thông IoT và đối soát')
    .build();

  const document = toOpenApi31(SwaggerModule.createDocument(app, config));
  const outDir = path.resolve('packages/contracts');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const outPath = path.join(outDir, 'openapi.json');
  fs.writeFileSync(outPath, JSON.stringify(document, null, 2), 'utf-8');
  fs.writeFileSync(path.join(outDir, 'openapi.yaml'), stringifyYaml(document), 'utf-8');
  console.log(`✓ OpenAPI specification successfully exported to ${outPath}`);

  await app.close();
  process.exit(0);
}

run().catch((err) => {
  console.error('Failed to export OpenAPI spec:', err);
  process.exit(1);
});
