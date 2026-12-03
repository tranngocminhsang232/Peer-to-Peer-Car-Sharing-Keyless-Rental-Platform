// Real HTTP/storage verification, no request interception or direct DB writes.
// Run against a disposable seeded environment, with VERIFY_PASSWORD set locally.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const require = createRequire(new URL('../apps/web/package.json', import.meta.url));
const { request } = require('@playwright/test');
const baseURL = process.env.VERIFY_BASE_URL || 'http://localhost:3000';
if (!process.env.VERIFY_PASSWORD) throw new Error('Set VERIFY_PASSWORD for seeded demo accounts.');
const contexts = [];
const steps = [];
async function call(context, path, method = 'GET', data, headers = {}) {
  const response = await context.fetch(`/api/v1/${path}`, { method, data, headers });
  const body = await response.json();
  assert.ok(response.ok(), `${method} ${path}: ${response.status()} ${JSON.stringify(body)}`);
  return body.data;
}
async function login(email) {
  const context = await request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
  contexts.push(context);
  const session = await call(context, 'auth/login', 'POST', {
    email,
    password: process.env.VERIFY_PASSWORD,
  });
  return { context, headers: { 'x-csrf-token': session.csrfToken } };
}
function passed(step) {
  steps.push(step);
  console.log(`PASS: ${step}`);
}
try {
  const renter = await login('renter1@carsharing.local');
  const owner = await login('owner1@carsharing.local');
  passed('Real session cookies / CSRF for renter and owner');
  const vehicles = await call(renter.context, 'vehicles?keylessOnly=true&pageSize=20');
  const vehicle = vehicles.find((item) => item.id === '10000000-0000-0000-0000-000000000004');
  assert.ok(vehicle);
  const dates = {
    startAt: new Date(Date.now() + 120000).toISOString(),
    endAt: new Date(Date.now() + 2 * 86400000).toISOString(),
  };
  const quote = await call(renter.context, 'pricing/quote', 'POST', {
    vehicleId: vehicle.id,
    ...dates,
    insurancePackage: 'BASIC',
  });
  assert.equal(quote.available, true);
  assert.equal(
    quote.totalVnd,
    quote.breakdown.subtotalVnd + quote.breakdown.serviceFeeVnd + quote.breakdown.depositVnd,
  );
  passed('Search and real quote with complete price integrity');
  const payload = {
    vehicleId: vehicle.id,
    ...dates,
    expectedTotalVnd: quote.totalVnd,
    pricingVersion: quote.pricingVersion,
    insurancePackage: 'BASIC',
  };
  const bookingHeaders = { ...renter.headers, 'Idempotency-Key': randomUUID() };
  const booking = await call(renter.context, 'bookings', 'POST', payload, bookingHeaders);
  const replay = await call(renter.context, 'bookings', 'POST', payload, bookingHeaders);
  assert.equal(replay.id, booking.id);
  assert.equal(booking.status, 'REQUESTED');
  passed('Created booking via API; retry returns same booking');
  const approved = await call(
    owner.context,
    `bookings/${booking.id}/approve`,
    'POST',
    {},
    owner.headers,
  );
  assert.equal(approved.status, 'APPROVED');
  passed('Owner approved actual booking');
  const payment = await call(
    renter.context,
    'payments/create-intent',
    'POST',
    { bookingId: booking.id, paymentType: 'FULL_PAYMENT' },
    renter.headers,
  );
  const paid = await call(
    renter.context,
    'payments/simulate',
    'POST',
    { transactionRef: payment.transactionRef, status: 'SUCCESS' },
    renter.headers,
  );
  assert.equal(paid.status, 'SUCCESS');
  passed('Payment sandbox success through actual API');
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  async function inspection(type, odometerKm, fuelPercent) {
    const photos = [];
    for (const angle of ['FRONT', 'REAR', 'LEFT', 'RIGHT']) {
      const intent = await call(
        renter.context,
        'media/upload-intents',
        'POST',
        {
          purpose: 'INSPECTION_PHOTO',
          mimeType: 'image/png',
          sizeBytes: png.length,
          bookingId: booking.id,
        },
        renter.headers,
      );
      const upload = await renter.context.put(intent.uploadUrl, {
        data: png,
        headers: intent.headers,
      });
      assert.ok(upload.ok(), `MinIO upload ${type} ${angle}`);
      const verified = await call(
        renter.context,
        `media/${intent.mediaId}/verify`,
        'POST',
        {},
        renter.headers,
      );
      assert.equal(verified.state, 'VERIFIED');
      const read = await call(renter.context, `media/${intent.mediaId}/read-url`);
      const image = await renter.context.get(read.url);
      assert.ok(image.ok());
      assert.deepEqual(await image.body(), png);
      photos.push({ angle, mediaId: intent.mediaId });
    }
    await call(
      renter.context,
      `bookings/${booking.id}/inspections`,
      'PUT',
      { type, odometerKm, fuelPercent, photos },
      renter.headers,
    );
    const finalized = await call(
      renter.context,
      `bookings/${booking.id}/inspections/${type}/finalize`,
      'POST',
      {},
      renter.headers,
    );
    assert.ok(finalized.finalizedAt);
    passed(`${type}: four real MinIO PUT/verify/GET round-trips and finalized inspection`);
  }
  await inspection('CHECK_IN', 15000, 90);
  const unlocked = await call(
    renter.context,
    `bookings/${booking.id}/keyless-operations`,
    'POST',
    { action: 'UNLOCK' },
    { ...renter.headers, 'Idempotency-Key': randomUUID() },
  );
  assert.equal(unlocked.status, 'SUCCESS');
  assert.equal((await call(renter.context, `bookings/${booking.id}`)).status, 'IN_PROGRESS');
  passed('Keyless simulator started actual booking without DB status edits');
  await inspection('CHECK_OUT', 15100, 85);
  await call(
    renter.context,
    `bookings/${booking.id}/keyless-operations`,
    'POST',
    { action: 'LOCK' },
    { ...renter.headers, 'Idempotency-Key': randomUUID() },
  );
  const completed = await call(
    renter.context,
    `bookings/${booking.id}/complete`,
    'POST',
    {},
    renter.headers,
  );
  assert.equal(completed.status, 'COMPLETED');
  passed('Locked car and completed trip via API');
  const settlement = await call(
    owner.context,
    `bookings/${booking.id}/settle-deposit`,
    'POST',
    { cleaningFeeVnd: 50000, otherSurchargeVnd: 0 },
    owner.headers,
  );
  assert.equal(settlement.status, 'SETTLED');
  assert.equal(settlement.refundAmountVnd, quote.breakdown.depositVnd - 200000);
  passed('Settled deposit: fuel difference and cleaning fee; sandbox refund');
  for (const actor of [renter, owner])
    await call(
      actor.context,
      `bookings/${booking.id}/reviews`,
      'POST',
      { score: 5, comment: 'Integration verification against real services.' },
      actor.headers,
    );
  const reviews = await call(renter.context, `bookings/${booking.id}/reviews`);
  assert.equal(reviews.length, 2);
  const ownerBookings = await call(owner.context, 'bookings?perspective=owner');
  assert.ok(ownerBookings.some((item) => item.id === booking.id && item.status === 'COMPLETED'));
  passed('Two-way reviews and completed booking visible to owner');
  console.log(
    JSON.stringify(
      {
        result: 'PASS',
        bookingId: booking.id,
        steps,
        note: 'Real API/PostgreSQL/MinIO; product payment and keyless remain simulators.',
      },
      null,
      2,
    ),
  );
} finally {
  await Promise.all(contexts.map((context) => context.dispose()));
}
