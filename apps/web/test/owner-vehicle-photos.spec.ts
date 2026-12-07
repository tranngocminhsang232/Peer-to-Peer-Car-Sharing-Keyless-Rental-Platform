import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const prisma = new PrismaClient();
const api = process.env.OWNER_PHOTO_TEST_API_URL || 'http://localhost:4000';
const suffix = randomUUID();
let ownerId: string | undefined;

test.afterAll(async () => {
  try {
    if (!ownerId) return;
    const media = await prisma.mediaObject.findMany({ where: { uploaderId: ownerId } });
    const requireApi = createRequire(path.resolve('../api/package.json'));
    const { S3Client, DeleteObjectCommand } = requireApi('@aws-sdk/client-s3');
    const s3 = new S3Client({
      endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000',
      region: process.env.S3_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY || process.env.S3_ACCESS_KEY_ID || 'minioadmin',
        secretAccessKey:
          process.env.S3_SECRET_KEY || process.env.S3_SECRET_ACCESS_KEY || 'minioadmin',
      },
      forcePathStyle: true,
    });
    try {
      for (const m of media) {
        for (const key of new Set([m.stagingKey, m.finalKey].filter(Boolean))) {
          await s3.send(
            new DeleteObjectCommand({
              Bucket:
                process.env.S3_BUCKET_PRIVATE || process.env.S3_BUCKET || 'car-sharing-private',
              Key: key,
            }),
          );
        }
      }
    } finally {
      s3.destroy();
    }
    await prisma.vehicle.deleteMany({ where: { ownerId } });
    await prisma.mediaObject.deleteMany({ where: { uploaderId: ownerId } });
    await prisma.refreshSession.deleteMany({ where: { userId: ownerId } });
    await prisma.user.delete({ where: { id: ownerId } });
  } finally {
    await prisma.$disconnect();
  }
});

test('uploaded covers remain distinct in owner cards after reload and publish', async ({
  page,
}) => {
  test.setTimeout(120000);
  // Optional forwarding uses the real API and storage, without fixture responses.
  if (api !== 'http://localhost:4000') {
    await page.route('**/api/v1/**', async (route) => {
      const url = new URL(route.request().url());
      await route.fulfill({
        response: await route.fetch({ url: `${api}${url.pathname}${url.search}` }),
      });
    });
  }
  const registration = await page.request.post(`${api}/api/v1/auth/register`, {
    data: {
      name: 'Photo regression',
      email: `photos-${suffix}@example.test`,
      phone: '0901234567',
      password: 'PhotosRegression123!',
    },
  });
  expect(registration.ok()).toBeTruthy();
  ownerId = (await registration.json()).data.user.id;
  await prisma.user.update({ where: { id: ownerId }, data: { kycStatus: 'VERIFIED' } });

  const covers: { id: string; url: string; bytes: Buffer }[] = [];
  for (let i = 1; i <= 2; i++) {
    await page.goto('/owner/vehicles/new');
    await page.locator('#vehicle-model').fill(`Photo ${suffix}-${i}`);
    await page.locator('#vehicle-plate').fill(`51A-${String((Date.now() % 90000) + 10000)}`);
    const filename = path.resolve(
      `public/images/vehicles/10000000-0000-0000-0000-${String(i).padStart(12, '0')}/cover.jpg`,
    );
    const bytes = await readFile(filename);
    await page.locator('#vehicle-photos-input').setInputFiles(filename);
    const created = page.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === '/api/v1/owner/vehicles' &&
        res.request().method() === 'POST',
    );
    await page.locator('#new-vehicle-submit-btn').click();
    const response = await created;
    expect(response.status(), await response.text()).toBe(201);
    const vehicle = (await response.json()).data;
    expect(vehicle.coverImageUrl).toMatch(/^\/api\/v1\/media\/finalized\/vehicle_photo\//);
    await expect(page).toHaveURL(/\/owner\/vehicles$/);
    const card = page.locator(`#owner-vehicle-card-${vehicle.id}`);
    await expect(card.locator('img')).toHaveAttribute('src', vehicle.coverImageUrl);
    await expect
      .poll(() =>
        card
          .locator('img')
          .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
      )
      .toBeTruthy();
    const image = await page.request.get(`${api}${vehicle.coverImageUrl}`);
    expect(image.status()).toBe(200);
    expect((await image.body()).equals(bytes)).toBeTruthy();
    covers.push({ id: vehicle.id, url: vehicle.coverImageUrl, bytes });
  }
  expect(covers[0]!.url).not.toBe(covers[1]!.url);
  expect(covers[0]!.bytes.equals(covers[1]!.bytes)).toBeFalsy();
  await page.reload();
  for (const cover of covers) {
    const card = page.locator(`#owner-vehicle-card-${cover.id}`);
    await expect(card.locator('img')).toHaveAttribute('src', cover.url);
    await card.locator(`#publish-btn-${cover.id}`).click();
    await expect(card.locator(`#vehicle-status-${cover.id}`)).toHaveText('ĐANG HOẠT ĐỘNG');
    await expect(card.locator('img')).toHaveAttribute('src', cover.url);
  }
});
