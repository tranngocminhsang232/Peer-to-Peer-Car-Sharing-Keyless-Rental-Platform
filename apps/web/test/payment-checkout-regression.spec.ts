import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();
const api = process.env.PAYMENT_TEST_API_URL || 'http://localhost:4000';
const password = 'CheckoutRegression123!';
const suffix = randomUUID();
let ownerId: string;
let renterId: string;
let vehicleId: string;
let ownerContext: BrowserContext;

test.beforeAll(async ({ browser }) => {
  ownerContext = await browser.newContext();
  for (const role of ['owner', 'renter']) {
    const response = await ownerContext.request.post(`${api}/api/v1/auth/register`, {
      data: {
        name: `QR test ${role}`,
        email: `qr-${role}-${suffix}@example.test`,
        phone: '0901234567',
        password,
      },
    });
    expect(response.ok()).toBeTruthy();
    const id = (await response.json()).data.user.id;
    if (role === 'owner') ownerId = id;
    else renterId = id;
    await prisma.user.update({ where: { id }, data: { kycStatus: 'VERIFIED' } });
  }
  const vehicle = await prisma.vehicle.create({
    data: {
      // Same UUID shape as existing seeded vehicles, which is not RFC UUID v4.
      id: `10000000-0000-0000-0000-${suffix.slice(-12)}`,
      ownerId,
      brand: 'Toyota',
      model: 'QR regression',
      year: 2025,
      plateNormalized: `QR-${suffix}`,
      city: 'TP. Hồ Chí Minh',
      pickupAddress: 'Test address',
      carType: 'SEDAN',
      transmission: 'AUTO',
      seats: 5,
      description: 'Isolated payment regression fixture',
      pricePerDayVnd: 1000000n,
      status: 'PUBLISHED',
    },
  });
  vehicleId = vehicle.id;
  const photo = await prisma.mediaObject.create({
    data: {
      uploaderId: ownerId,
      vehicleId,
      purpose: 'VEHICLE_PHOTO',
      state: 'VERIFIED',
      stagingKey: `regression/${suffix}.jpg`,
      mimeType: 'image/jpeg',
      sizeBytes: 100,
      checksum: suffix,
    },
  });
  await prisma.vehiclePhoto.create({ data: { vehicleId, mediaId: photo.id, position: 0 } });
  const login = await ownerContext.request.post(`${api}/api/v1/auth/login`, {
    data: { email: `qr-owner-${suffix}@example.test`, password },
  });
  expect(login.ok()).toBeTruthy();
});

test.afterAll(async () => {
  await ownerContext?.close();
  if (vehicleId) {
    const rows = await prisma.booking.findMany({ where: { vehicleId }, select: { id: true } });
    const bookingId = { in: rows.map((x) => x.id) };
    await prisma.notification.deleteMany({ where: { bookingId } });
    await prisma.idempotencyRecord.deleteMany({ where: { bookingId } });
    await prisma.payment.deleteMany({ where: { bookingId } });
    await prisma.vehicleCalendar.deleteMany({ where: { vehicleId } });
    await prisma.bookingEvent.deleteMany({ where: { bookingId } });
    await prisma.pricingSnapshot.deleteMany({ where: { bookingId } });
    await prisma.booking.deleteMany({ where: { vehicleId } });
    await prisma.vehiclePhoto.deleteMany({ where: { vehicleId } });
    await prisma.mediaObject.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.delete({ where: { id: vehicleId } });
  }
  const ids = [ownerId, renterId].filter(Boolean);
  await prisma.refreshSession.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

async function openCheckout(page: Page) {
  // Use the web server's real API proxy. Forward only for an explicitly isolated API.
  if (api !== 'http://localhost:4000') {
    await page.route('**/api/v1/**', async (route) => {
      const url = new URL(route.request().url());
      const response = await route.fetch({ url: `${api}${url.pathname}${url.search}` });
      await route.fulfill({ response });
    });
  }
  const login = await page.request.post(`${api}/api/v1/auth/login`, {
    data: { email: `qr-renter-${suffix}@example.test`, password },
  });
  expect(login.ok()).toBeTruthy();
  const start = new Date(Date.now() + 35 * 86400000);
  const end = new Date(start.getTime() + 2 * 86400000);
  await page.goto(
    `/checkout?${new URLSearchParams({ vehicleId, startAt: start.toISOString(), endAt: end.toISOString() })}`,
  );
  await page.locator('#confirm-booking-btn').click();
  await expect(page.locator('#payment-modal-content')).toBeVisible();
  const payment = await prisma.payment.findFirstOrThrow({
    where: { renterId, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  });
  const ownerList = await ownerContext.request.get(`${api}/api/v1/bookings?perspective=owner`);
  expect((await ownerList.json()).data).toHaveLength(0);
  expect(
    await prisma.notification.count({ where: { userId: ownerId, bookingId: payment.bookingId } }),
  ).toBe(0);
  return payment;
}

async function expectCancelled(bookingId: string) {
  expect((await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).status).toBe(
    'CANCELLED',
  );
  expect(await prisma.vehicleCalendar.count({ where: { bookingId, releasedAt: null } })).toBe(0);
  expect(await prisma.notification.count({ where: { userId: ownerId, bookingId } })).toBe(0);
  const response = await ownerContext.request.get(`${api}/api/v1/bookings?perspective=owner`);
  expect((await response.json()).data).toHaveLength(0);
}

test('closing QR cancels the hold, stops late payment and never sends owner a request', async ({
  page,
}) => {
  const payment = await openCheckout(page);
  await page.locator('#close-payment-modal-btn').click();
  await expect(page.locator('#payment-modal-content')).toBeHidden();
  await expect(
    page.getByText('Đã hủy yêu cầu đặt xe và đóng cổng thanh toán.', { exact: true }),
  ).toBeVisible();
  await expectCancelled(payment.bookingId);
  const late = await page.request.post(`${api}/api/v1/payments/simulate`, {
    headers: {
      'x-csrf-token': (await (await page.request.get(`${api}/api/v1/auth/csrf`)).json()).data
        .csrfToken,
    },
    data: { transactionRef: payment.transactionRef, status: 'SUCCESS' },
  });
  expect((await late.json()).data.status).toBe('CANCELLED');
  await expectCancelled(payment.bookingId);
});

test('failed cancellation keeps QR open and allows retry without claiming success', async ({
  page,
}) => {
  const payment = await openCheckout(page);
  await page.route('**/api/v1/bookings/*/cancel', (route) => route.abort(), { times: 1 });
  await page.locator('#close-payment-modal-btn').click();
  await expect(page.locator('#payment-modal-content')).toBeVisible();
  await expect(page.locator('#close-payment-modal-btn')).toBeEnabled();
  expect(
    (await prisma.booking.findUniqueOrThrow({ where: { id: payment.bookingId } })).status,
  ).toBe('REQUESTED');
  await page.locator('#close-payment-modal-btn').click();
  await expect(page.locator('#payment-modal-content')).toBeHidden();
  await expectCancelled(payment.bookingId);
});

test('simulated failure cancels booking and releases the hold without an owner request', async ({
  page,
}) => {
  const payment = await openCheckout(page);
  await page.locator('#simulate-payment-failed-btn').click();
  await expect(page.locator('#payment-modal-content')).toBeHidden();
  await expectCancelled(payment.bookingId);
});

test('success sends exactly one owner request and remains idempotent on replay', async ({
  page,
}) => {
  const payment = await openCheckout(page);
  await page.locator('#simulate-payment-success-btn').click();
  await expect(page).toHaveURL(new RegExp(`/bookings/${payment.bookingId}`));
  await expect(page.getByRole('status').filter({ hasText: 'Đã thanh toán' })).toBeVisible();
  await expect(page.locator('#pay-deposit-btn')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'Đã thanh toán' })).toBeVisible();
  await expect(page.locator('#pay-deposit-btn')).toHaveCount(0);
  const response = await ownerContext.request.get(`${api}/api/v1/bookings?perspective=owner`);
  expect((await response.json()).data.map((x: { id: string }) => x.id)).toEqual([
    payment.bookingId,
  ]);
  const replay = await page.request.post(`${api}/api/v1/payments/simulate`, {
    headers: {
      'x-csrf-token': (await (await page.request.get(`${api}/api/v1/auth/csrf`)).json()).data
        .csrfToken,
    },
    data: { transactionRef: payment.transactionRef, status: 'SUCCESS' },
  });
  expect(replay.ok()).toBeTruthy();
  expect(
    await prisma.notification.count({
      where: { userId: ownerId, bookingId: payment.bookingId, type: 'BOOKING_REQUESTED' },
    }),
  ).toBe(1);
  // The server also rejects a second checkout after full payment.
  const tokenResponse = await page.request.get(`${api}/api/v1/auth/csrf`);
  const { csrfToken } = (await tokenResponse.json()).data;
  const retryResponse = await page.request.post(`${api}/api/v1/payments/create-intent`, {
    headers: { 'x-csrf-token': csrfToken },
    data: { bookingId: payment.bookingId, paymentType: 'FULL_PAYMENT' },
  });
  expect(retryResponse.status()).toBe(409);
  expect((await retryResponse.json()).error.code).toBe('ALREADY_PAID');
  expect(
    (await prisma.booking.findUniqueOrThrow({ where: { id: payment.bookingId } })).status,
  ).toBe('REQUESTED');
});

test('owner cannot rent their own vehicle from details, checkout, or the API', async () => {
  const page = await ownerContext.newPage();
  const base = process.env.UI_BASE_URL || 'http://localhost:3000';
  await page.goto(`${base}/vehicles/${vehicleId}`);
  await expect(page.locator('#proceed-to-book-btn')).toBeDisabled();
  await expect(page.locator('#proceed-to-book-btn')).toContainText(
    'Bạn không thể thuê xe của chính mình',
  );
  const startAt = new Date(Date.now() + 70 * 86400000).toISOString();
  const endAt = new Date(Date.now() + 72 * 86400000).toISOString();
  await page.goto(`${base}/checkout?${new URLSearchParams({ vehicleId, startAt, endAt })}`);
  await expect(page.locator('#confirm-booking-btn')).toBeDisabled();
  await expect(page.locator('#confirm-booking-btn')).toContainText(
    'Bạn không thể thuê xe của chính mình',
  );
  const token = (await (await ownerContext.request.get(`${api}/api/v1/auth/csrf`)).json()).data
    .csrfToken;
  const response = await ownerContext.request.post(`${api}/api/v1/bookings`, {
    headers: { 'x-csrf-token': token, 'Idempotency-Key': randomUUID() },
    data: { vehicleId, startAt, endAt, expectedTotalVnd: 7200000 },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).error.code).toBe('SELF_BOOKING_FORBIDDEN');
  expect(await prisma.booking.count({ where: { vehicleId, renterId: ownerId } })).toBe(0);
  await page.close();
});

test('owner can pause and reactivate a vehicle without cancelling existing bookings', async ({
  request,
}) => {
  const before = await prisma.booking.findMany({
    where: { vehicleId },
    select: { id: true, status: true },
    orderBy: { id: 'asc' },
  });
  const page = await ownerContext.newPage();
  await page.goto(`${process.env.UI_BASE_URL || 'http://localhost:3000'}/owner/vehicles`);
  await page.locator(`#unpublish-btn-${vehicleId}`).click();
  await expect(page.locator(`#vehicle-status-${vehicleId}`)).toContainText('KHÔNG HOẠT ĐỘNG');
  expect((await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } })).status).toBe(
    'ARCHIVED',
  );
  expect((await request.get(`${api}/api/v1/vehicles/${vehicleId}`)).status()).toBe(404);
  const search = await request.get(`${api}/api/v1/vehicles?q=QR%20regression`);
  expect((await search.json()).data.some((v: { id: string }) => v.id === vehicleId)).toBe(false);
  expect(
    await prisma.booking.findMany({
      where: { vehicleId },
      select: { id: true, status: true },
      orderBy: { id: 'asc' },
    }),
  ).toEqual(before);
  await page.locator(`#publish-btn-${vehicleId}`).click();
  await expect(page.locator(`#vehicle-status-${vehicleId}`)).toContainText('ĐANG HOẠT ĐỘNG');
  expect((await request.get(`${api}/api/v1/vehicles/${vehicleId}`)).status()).toBe(200);
  await page.close();
});

test('another user cannot pause the owner vehicle', async ({ request }) => {
  const login = await request.post(`${api}/api/v1/auth/login`, {
    data: { email: `qr-renter-${suffix}@example.test`, password },
  });
  const token = (await login.json()).data.csrfToken;
  const result = await request.post(`${api}/api/v1/owner/vehicles/${vehicleId}/unpublish`, {
    headers: { 'x-csrf-token': token },
  });
  expect(result.status()).toBe(403);
  expect((await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } })).status).toBe(
    'PUBLISHED',
  );
});

test('unverified owners cannot create, publish, approve, or receive new bookings; pausing stays available', async ({
  request,
}) => {
  const page = await ownerContext.newPage();
  const base = process.env.UI_BASE_URL || 'http://localhost:3000';
  const login = await request.post(`${api}/api/v1/auth/login`, {
    data: { email: `qr-renter-${suffix}@example.test`, password },
  });
  const renterCsrf = (await login.json()).data.csrfToken;
  const paidBooking = await prisma.booking.findFirstOrThrow({
    where: { vehicleId, payments: { some: { status: 'SUCCESS' } } },
  });
  try {
    for (const status of ['NONE', 'PENDING', 'REJECTED'] as const) {
      await prisma.user.update({ where: { id: ownerId }, data: { kycStatus: status } });
      await page.goto(`${base}/owner/vehicles/new`);
      await expect(page.getByRole('heading', { name: 'Xác thực KYC để đăng xe' })).toBeVisible();
      await expect(page.locator('#new-vehicle-submit-btn')).toHaveCount(0);
      const csrf = (await (await ownerContext.request.get(`${api}/api/v1/auth/csrf`)).json()).data
        .csrfToken;
      for (const path of [
        '/owner/vehicles',
        `/owner/vehicles/${vehicleId}/publish`,
        `/bookings/${paidBooking.id}/approve`,
      ]) {
        const response = await ownerContext.request.post(`${api}/api/v1${path}`, {
          headers: { 'x-csrf-token': csrf },
          data: {},
        });
        expect(response.status()).toBe(403);
        expect((await response.json()).error.code).toBe('KYC_REQUIRED');
      }
      const booking = await request.post(`${api}/api/v1/bookings`, {
        headers: { 'x-csrf-token': renterCsrf, 'Idempotency-Key': randomUUID() },
        data: {
          vehicleId,
          startAt: new Date(Date.now() + 80 * 86400000).toISOString(),
          endAt: new Date(Date.now() + 82 * 86400000).toISOString(),
          expectedTotalVnd: 7200000,
        },
      });
      expect(booking.status()).toBe(409);
      expect((await booking.json()).error.code).toBe('OWNER_KYC_REQUIRED');
    }
    await page.goto(`${base}/owner/vehicles`);
    await expect(page.getByRole('link', { name: 'Xác thực để đăng xe' })).toBeVisible();
    await page.locator(`#unpublish-btn-${vehicleId}`).click();
    await expect(page.locator(`#vehicle-status-${vehicleId}`)).toContainText('KHÔNG HOẠT ĐỘNG');
    await expect(page.locator(`#publish-btn-${vehicleId}`)).toBeDisabled();
    await prisma.user.update({ where: { id: ownerId }, data: { kycStatus: 'VERIFIED' } });
    await page.reload();
    await page.locator(`#publish-btn-${vehicleId}`).click();
    await expect(page.locator(`#vehicle-status-${vehicleId}`)).toContainText('ĐANG HOẠT ĐỘNG');
    await page.goto(`${base}/owner/vehicles/new`);
    await expect(page.locator('#new-vehicle-submit-btn')).toBeVisible();
  } finally {
    await prisma.user.update({ where: { id: ownerId }, data: { kycStatus: 'VERIFIED' } });
    await page.close();
  }
});

test('owner sees an ongoing legacy trip without payment records and its calendar still blocks overlapping rentals', async ({
  request,
}) => {
  const startAt = new Date(Date.now() + 100 * 86400000);
  const endAt = new Date(startAt.getTime() + 2 * 86400000);
  const legacy = await prisma.booking.create({
    data: {
      vehicleId,
      renterId,
      ownerId,
      status: 'IN_PROGRESS',
      startAt,
      endAt,
      requestExpiresAt: new Date(Date.now() - 86400000),
    },
  });
  await prisma.vehicleCalendar.create({
    data: { vehicleId, bookingId: legacy.id, kind: 'BOOKING', startAt, endAt },
  });
  const response = await ownerContext.request.get(
    `${api}/api/v1/bookings?perspective=owner&status=IN_PROGRESS`,
  );
  expect((await response.json()).data.map((b: { id: string }) => b.id)).toContain(legacy.id);
  expect((await ownerContext.request.get(`${api}/api/v1/bookings/${legacy.id}`)).status()).toBe(
    200,
  );
  const quote = await request.post(`${api}/api/v1/pricing/quote`, {
    data: { vehicleId, startAt: startAt.toISOString(), endAt: endAt.toISOString() },
  });
  const data = (await quote.json()).data;
  expect(data.available).toBe(false);
  expect(data.unavailableReason).toContain('Xe đang có chuyến thuê');
  const page = await ownerContext.newPage();
  await page.goto(`${process.env.UI_BASE_URL || 'http://localhost:3000'}/owner/bookings`);
  await page.getByRole('button', { name: 'Tất cả yêu cầu' }).click();
  await expect(page.getByTestId(`owner-booking-card-${legacy.id}`)).toBeVisible();
  await page.close();
});

test('owner manages personal busy calendar in the browser', async () => {
  const page = await ownerContext.newPage();
  await page.goto((process.env.UI_BASE_URL || 'http://localhost:3000') + '/owner/vehicles');
  await page.getByRole('button', { name: 'Quản lý lịch bận' }).click();
  const start = new Date(Date.now() + 150 * 86400000);
  const end = new Date(start.getTime() + 86400000);
  const local = (value: Date) =>
    new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  await page.locator('input[name=start]').fill(local(start));
  await page.locator('input[name=end]').fill(local(end));
  await page.locator('input[name=reason]').fill('Bảo dưỡng kiểm thử');
  await page.getByRole('button', { name: 'Chặn lịch', exact: true }).click();
  await expect(page.getByText('Bảo dưỡng kiểm thử', { exact: true })).toBeVisible();
  const blocked = await prisma.vehicleCalendar.count({
    where: { vehicleId, kind: 'OWNER_BLOCK', releasedAt: null },
  });
  expect(blocked).toBe(1);
  await page.getByRole('button', { name: 'Gỡ lịch bận' }).click();
  await expect(page.getByText('Chưa có lịch bận.', { exact: true })).toBeVisible();
  await page.close();
});
test('ordinary users cannot list or approve KYC through HTTP even with a valid session', async () => {
  const token = (await (await ownerContext.request.get(api + '/api/v1/auth/csrf')).json()).data
    .csrfToken;
  const listing = await ownerContext.request.get(api + '/api/v1/users/admin/driver-licenses');
  expect(listing.status()).toBe(403);
  const approval = await ownerContext.request.post(
    api + '/api/v1/users/' + renterId + '/driver-license/verify',
    {
      headers: { 'x-csrf-token': token },
      data: { status: 'VERIFIED' },
    },
  );
  expect(approval.status()).toBe(403);
  expect((await approval.json()).error.code).toBe('ADMIN_REQUIRED');
});
