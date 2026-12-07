import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PrismaService } from '../src/prisma/prisma.service';
import { AdminGuard } from '../src/auth/guards/admin.guard';
import { BookingExpiryService } from '../src/payments/booking-expiry.service';
import { closeBookingResources } from '../src/payments/booking-closure';
import { OwnerVehiclesService } from '../src/vehicles/owner-vehicles.service';
import { UsersService } from '../src/users/users.service';
import { randomUUID } from 'node:crypto';

test('admin access, calendar conflicts, expiry and sandbox refunds use real PostgreSQL', async () => {
  const p = new PrismaService();
  const suffix = randomUUID();
  let ownerId = '',
    renterId = '',
    vehicleId = '';
  try {
    const owner = await p.user.create({
      data: { name: 'Audit owner', emailNormalized: suffix + '@owner.test', phone: '0901234567' },
    });
    ownerId = owner.id;
    const renter = await p.user.create({
      data: { name: 'Audit renter', emailNormalized: suffix + '@renter.test', phone: '0901234568' },
    });
    renterId = renter.id;
    const guard = new AdminGuard(p);
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ user: { id: owner.id } }) }),
    } as any;
    await assert.rejects(() => guard.canActivate(context));
    await p.user.update({ where: { id: owner.id }, data: { isAdmin: true } });
    assert.equal(await guard.canActivate(context), true);
    const vehicle = await p.vehicle.create({
      data: {
        ownerId,
        brand: 'Audit',
        model: 'Fixture',
        year: 2025,
        plateNormalized: suffix,
        city: 'Test',
        pickupAddress: 'Test',
        carType: 'SEDAN',
        transmission: 'AUTO',
        seats: 4,
        description: 'test',
        pricePerDayVnd: 1000000n,
      },
    });
    vehicleId = vehicle.id;
    const startAt = new Date(Date.now() + 86400000),
      endAt = new Date(Date.now() + 2 * 86400000);
    const service = new OwnerVehiclesService(p);
    const block = await service.createBlock(vehicleId, ownerId, {
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
    });
    await assert.rejects(() =>
      service.createBlock(vehicleId, renterId, {
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
      }),
    );
    await assert.rejects(() =>
      service.createBlock(vehicleId, ownerId, {
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
      }),
    );
    await service.releaseBlock(vehicleId, block.id, ownerId);
    const booking = await p.booking.create({
      data: {
        ownerId,
        renterId,
        vehicleId,
        startAt,
        endAt,
        status: 'REQUESTED',
        requestExpiresAt: new Date(Date.now() - 1000),
      },
    });
    await p.vehicleCalendar.create({
      data: { vehicleId, bookingId: booking.id, kind: 'BOOKING', startAt, endAt },
    });
    await p.payment.create({
      data: {
        bookingId: booking.id,
        renterId,
        amountVnd: 7200000n,
        paymentType: 'FULL_PAYMENT',
        status: 'SUCCESS',
        provider: 'SANDBOX_GATEWAY',
        transactionRef: suffix,
      },
    });
    await new BookingExpiryService(p).sweep();
    assert.equal(
      (await p.booking.findUniqueOrThrow({ where: { id: booking.id } })).status,
      'EXPIRED',
    );
    assert.equal(
      await p.vehicleCalendar.count({ where: { bookingId: booking.id, releasedAt: null } }),
      0,
    );
    await p.$transaction((tx) => closeBookingResources(tx, booking.id, renterId));
    const refunds = await p.payment.findMany({
      where: { bookingId: booking.id, paymentType: 'REFUND' },
    });
    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]!.amountVnd, 7200000n);
  } finally {
    const ids = (await p.booking.findMany({ where: { vehicleId }, select: { id: true } })).map(
      (b) => b.id,
    );
    await p.notification.deleteMany({ where: { bookingId: { in: ids } } });
    await p.bookingEvent.deleteMany({ where: { bookingId: { in: ids } } });
    await p.payment.deleteMany({ where: { bookingId: { in: ids } } });
    await p.vehicleCalendar.deleteMany({ where: { vehicleId } });
    await p.booking.deleteMany({ where: { vehicleId } });
    if (vehicleId) await p.vehicle.delete({ where: { id: vehicleId } });
    await p.user.deleteMany({ where: { id: { in: [ownerId, renterId] } } });
    await p.$disconnect();
  }
});
test('KYC age rejects under 18 and 71, accepts 18 and 70', async () => {
  const service = new UsersService({
    driverLicense: { findUnique: async () => null },
    $transaction: async () => {
      throw new Error('VALID_AGE_REACHED_STORAGE');
    },
  } as any);
  const now = new Date();
  for (const age of [17, 18, 70, 71]) {
    const dob = new Date(now);
    dob.setUTCFullYear(now.getUTCFullYear() - age);
    const dto = {
      licenseNumber: '123456789012',
      fullName: 'Audit',
      dateOfBirth: dob.toISOString().slice(0, 10),
      licenseClass: 'B2',
      expiryDate: '2040-12-31',
    };
    await assert.rejects(
      () => service.submitDriverLicense('audit', dto),
      (e: any) =>
        age === 18 || age === 70
          ? e.message === 'VALID_AGE_REACHED_STORAGE'
          : e.getStatus() === 400,
    );
  }
});
