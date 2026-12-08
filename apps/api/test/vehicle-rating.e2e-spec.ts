import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter, TransformInterceptor } from '../src/common';

describe('Rating ordering and pagination (real PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const brand = `Rating-${randomUUID()}`;
  const ids = Array.from({ length: 4 }, () => randomUUID());
  before(async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    prisma = app.get(PrismaService);
    const owner = await prisma.user.findUniqueOrThrow({
      where: { emailNormalized: 'owner1@carsharing.local' },
    });
    const renter = await prisma.user.findUniqueOrThrow({
      where: { emailNormalized: 'renter1@carsharing.local' },
    });
    for (let i = 0; i < ids.length; i++) {
      const vehicle = await prisma.vehicle.create({
        data: {
          id: ids[i]!,
          ownerId: owner.id,
          brand,
          model: `Rating ${i}`,
          year: 2024,
          plateNormalized: `R-${ids[i]}`,
          city: 'Hà Nội',
          pickupAddress: 'Synthetic rating test address',
          carType: 'SEDAN',
          transmission: 'AUTO',
          seats: 5,
          description: 'Isolated rating regression fixture',
          pricePerDayVnd: 500000n,
          status: 'PUBLISHED',
        },
      });
      // One 5-star review, three 2-star reviews, two 5-star reviews, then unrated.
      const scores = [[5], [2, 2, 2], [5, 5], []][i]!;
      for (const score of scores) {
        const booking = await prisma.booking.create({
          data: {
            vehicleId: vehicle.id,
            renterId: renter.id,
            ownerId: owner.id,
            status: 'COMPLETED',
            startAt: new Date('2026-01-01'),
            endAt: new Date('2026-01-02'),
            requestExpiresAt: new Date('2026-01-01'),
          },
        });
        await prisma.review.create({
          data: {
            bookingId: booking.id,
            authorId: renter.id,
            targetUserId: owner.id,
            score,
            comment: 'Synthetic review',
          },
        });
      }
    }
  });
  after(async () => {
    if (prisma) {
      await prisma.review.deleteMany({ where: { booking: { vehicleId: { in: ids } } } });
      await prisma.booking.deleteMany({ where: { vehicleId: { in: ids } } });
      await prisma.vehicle.deleteMany({ where: { id: { in: ids } } });
    }
    await app?.close();
  });
  it('ranks average score before booking popularity, uses review count to break ties and puts unrated last', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/vehicles')
      .query({ brand, sort: 'rating_desc', pageSize: 10 })
      .expect(200);
    assert.deepEqual(
      response.body.data.map((v: any) => v.id),
      [ids[2], ids[0], ids[1], ids[3]],
    );
    assert.deepEqual(
      response.body.data.map((v: any) => v.reviewCount),
      [2, 1, 3, 0],
    );
  });
  it('orders globally before pagination and keeps filters on every page', async () => {
    const expected = [ids[2], ids[0], ids[1], ids[3]];
    for (let page = 1; page <= 4; page++) {
      const response = await request(app.getHttpServer())
        .get('/api/v1/vehicles')
        .query({ brand, city: 'Hà Nội', sort: 'rating_desc', pageSize: 1, page })
        .expect(200);
      assert.equal(response.body.meta.total, 4);
      assert.equal(response.body.data[0].id, expected[page - 1]);
    }
    const empty = await request(app.getHttpServer())
      .get('/api/v1/vehicles')
      .query({ brand, city: 'Đà Nẵng', sort: 'rating_desc' })
      .expect(200);
    assert.deepEqual(empty.body.data, []);
  });
});
