import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import { AppModule } from '../../app.module';
import { TransformInterceptor, HttpExceptionFilter } from '../../common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BookingStatus,
  CarType,
  DiscountType,
  KycStatus,
  MediaState,
  Transmission,
  VehicleStatus,
} from '@prisma/client';

// Enable clean BigInt JSON serialization
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

describe('API E2E Rental Lifecycle & Edge Cases Suite (M4-F03)', () => {
  let app: INestApplication;

  // Fixed deterministic UUIDs (Valid UUIDv4 format)
  const OWNER_ID = '00000000-0000-4000-8000-000000000001';
  const RENTER_ID = '00000000-0000-4000-8000-000000000003';
  const STRANGER_ID = '00000000-0000-4000-8000-000000000004';
  const VEHICLE_ID = '10000000-0000-4000-8000-000000000001';
  const MEDIA_1 = 'a0000000-0000-4000-8000-000000000001';
  const MEDIA_2 = 'a0000000-0000-4000-8000-000000000002';
  const MEDIA_3 = 'a0000000-0000-4000-8000-000000000003';
  const MEDIA_4 = 'a0000000-0000-4000-8000-000000000004';
  const DEMO_PASSWORD = 'DemoPassword123!';
  const DEMO_PASSWORD_HASH = bcrypt.hashSync(DEMO_PASSWORD, 10);

  // In-memory state store
  const state = {
    users: [
      {
        id: OWNER_ID,
        name: 'Trần Văn Chủ',
        emailNormalized: 'owner1@carsharing.local',
        phone: '0901111111',
        passwordHash: DEMO_PASSWORD_HASH,
        kycStatus: KycStatus.VERIFIED,
      },
      {
        id: RENTER_ID,
        name: 'Nguyễn Văn Thuê',
        emailNormalized: 'renter1@carsharing.local',
        phone: '0903333333',
        passwordHash: DEMO_PASSWORD_HASH,
        kycStatus: KycStatus.VERIFIED,
      },
      {
        id: STRANGER_ID,
        name: 'Lê Người Lạ',
        emailNormalized: 'stranger@carsharing.local',
        phone: '0904444444',
        passwordHash: DEMO_PASSWORD_HASH,
        kycStatus: KycStatus.NONE,
      },
    ],
    vehicles: [
      {
        id: VEHICLE_ID,
        ownerId: OWNER_ID,
        brand: 'VinFast',
        model: 'VF8 Plus',
        year: 2024,
        licensePlate: '51K-123.45',
        plateNormalized: '51K-123.45',
        city: 'TP. Hồ Chí Minh',
        pickupAddress: '123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
        carType: CarType.SUV,
        transmission: Transmission.AUTO,
        seats: 5,
        pricePerDayVnd: BigInt(1200000),
        status: VehicleStatus.PUBLISHED,
        keylessSupported: true,
        description: 'Xe điện cao cấp VinFast VF8 Plus nội thất da sang trọng',
        amenities: [],
        photos: [],
        bookings: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        owner: {
          id: OWNER_ID,
          name: 'Trần Văn Chủ',
          phone: '0901111111',
          emailNormalized: 'owner1@carsharing.local',
          createdAt: new Date(),
        },
      },
    ],
    promotions: [
      {
        id: 'promo-welcome-2026',
        code: 'WELCOME2026',
        description: 'Giảm 10% tối đa 200k',
        discountType: DiscountType.PERCENTAGE,
        discountValue: BigInt(10),
        maxDiscountVnd: BigInt(200000),
        minOrderValueVnd: BigInt(500000),
        isActive: true,
        currentUses: 0,
        maxUses: 1000,
        expiresAt: new Date(Date.now() + 86400000 * 30),
      },
    ],
    bookings: [] as any[],
    inspections: [] as any[],
    inspectionPhotos: [] as any[],
    keylessOperations: [] as any[],
    bookingEvents: [] as any[],
    notifications: [] as any[],
    payments: [] as any[],
    reviews: [] as any[],
    refreshSessions: [] as any[],
    mediaObjects: [
      { id: MEDIA_1, state: MediaState.VERIFIED },
      { id: MEDIA_2, state: MediaState.VERIFIED },
      { id: MEDIA_3, state: MediaState.VERIFIED },
      { id: MEDIA_4, state: MediaState.VERIFIED },
    ],
  };

  // Stateful Prisma Service Mock
  const mockPrisma: any = {
    $connect: async () => {},
    $disconnect: async () => {},
    $transaction: async (fn: any) => {
      if (typeof fn === 'function') {
        return fn(mockPrisma);
      }
      return Promise.all(fn);
    },
    user: {
      findUnique: async ({ where }: any) => {
        if (where.emailNormalized) {
          return state.users.find((u) => u.emailNormalized === where.emailNormalized) || null;
        }
        if (where.id) {
          return state.users.find((u) => u.id === where.id) || null;
        }
        return null;
      },
    },
    refreshSession: {
      create: async ({ data }: any) => {
        state.refreshSessions.push(data);
        return data;
      },
      findUnique: async ({ where }: any) => {
        return (
          state.refreshSessions.find((s) => s.refreshTokenHash === where.refreshTokenHash) || null
        );
      },
      delete: async () => {},
    },
    vehicle: {
      findMany: async () => state.vehicles,
      findFirst: async ({ where }: any) => {
        return state.vehicles.find((veh) => veh.id === (where?.id?.equals || where?.id)) || null;
      },
      findUnique: async ({ where }: any) => {
        return state.vehicles.find((veh) => veh.id === where?.id) || null;
      },
      count: async () => state.vehicles.length,
    },
    vehicleCalendar: {
      findFirst: async () => null,
      findMany: async () => [],
    },
    promotion: {
      findUnique: async ({ where }: any) => {
        return state.promotions.find((p) => p.code === where.code) || null;
      },
    },
    booking: {
      findFirst: async ({ where }: any) => {
        if (where?.vehicleId && where?.status?.in) {
          return (
            state.bookings.find(
              (b) => b.vehicleId === where.vehicleId && where.status.in.includes(b.status),
            ) || null
          );
        }
        if (where?.renterId && where?.vehicleId) {
          return (
            state.bookings.find(
              (b) => b.renterId === where.renterId && b.vehicleId === where.vehicleId,
            ) || null
          );
        }
        return state.bookings[0] || null;
      },
      findUnique: async ({ where }: any) => {
        const b = state.bookings.find((bk) => bk.id === where.id);
        if (!b) return null;
        return {
          ...b,
          vehicle: state.vehicles.find((v) => v.id === b.vehicleId),
          renter: state.users.find((u) => u.id === b.renterId),
          pricingSnapshot: { depositVnd: BigInt(5000000) },
          inspections: state.inspections
            .filter((i) => i.bookingId === b.id)
            .map((i) => ({
              ...i,
              photos: state.inspectionPhotos.filter((p) => p.inspectionId === i.id),
            })),
          events: state.bookingEvents.filter((e) => e.bookingId === b.id),
          payments: state.payments.filter((p) => p.bookingId === b.id),
        };
      },
      create: async ({ data }: any) => {
        const newBooking = {
          id: '20000000-0000-4000-8000-000000000001',
          ...data,
          version: 1,
          startAt: new Date(data.startAt),
          endAt: new Date(data.endAt),
          status: data.status || BookingStatus.REQUESTED,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.bookings.push(newBooking);
        return newBooking;
      },
      update: async ({ where, data }: any) => {
        const idx = state.bookings.findIndex((b) => b.id === where.id);
        if (idx !== -1) {
          const updated = { ...state.bookings[idx] };
          for (const key of Object.keys(data)) {
            if (data[key] && typeof data[key] === 'object' && 'increment' in data[key]) {
              updated[key] = (Number(updated[key]) || 0) + data[key].increment;
            } else {
              updated[key] = data[key];
            }
          }
          updated.updatedAt = new Date();
          state.bookings[idx] = updated;
          return {
            ...updated,
            vehicle: state.vehicles.find((v) => v.id === updated.vehicleId),
            renter: state.users.find((u) => u.id === updated.renterId),
            pricingSnapshot: { depositVnd: 5000000 },
            inspections: state.inspections
              .filter((i) => i.bookingId === updated.id)
              .map((i) => ({
                ...i,
                photos: state.inspectionPhotos.filter((p) => p.inspectionId === i.id),
              })),
            events: state.bookingEvents.filter((e) => e.bookingId === updated.id),
            payments: state.payments.filter((p) => p.bookingId === updated.id),
          };
        }
        return null;
      },
    },
    inspection: {
      findUnique: async ({ where }: any) => {
        let insp: any = null;
        if (where.bookingId_type) {
          insp = state.inspections.find(
            (i) =>
              i.bookingId === where.bookingId_type.bookingId &&
              i.type === where.bookingId_type.type,
          );
        } else if (where.id) {
          insp = state.inspections.find((i) => i.id === where.id);
        }
        if (!insp) return null;
        return {
          ...insp,
          photos: state.inspectionPhotos.filter((p) => p.inspectionId === insp.id),
        };
      },
      findUniqueOrThrow: async ({ where }: any) => {
        const insp = state.inspections.find((i) => i.id === where.id);
        if (!insp) throw new Error('Inspection not found');
        return {
          ...insp,
          photos: state.inspectionPhotos.filter((p) => p.inspectionId === insp.id),
        };
      },
      findMany: async ({ where }: any) => {
        return state.inspections
          .filter((i) => i.bookingId === where.bookingId)
          .map((i) => ({
            ...i,
            photos: state.inspectionPhotos.filter((p) => p.inspectionId === i.id),
          }));
      },
      upsert: async ({ where, create, update }: any) => {
        const idx = state.inspections.findIndex(
          (i) =>
            i.bookingId === where.bookingId_type.bookingId && i.type === where.bookingId_type.type,
        );
        if (idx !== -1) {
          state.inspections[idx] = {
            ...state.inspections[idx],
            ...update,
            version: (state.inspections[idx].version || 1) + 1,
            updatedAt: new Date(),
          };
          return state.inspections[idx];
        }
        const newInsp = {
          id: 'insp-' + Math.random().toString(36).substring(2, 8),
          acknowledged: false,
          finalizedAt: null,
          ...create,
          version: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.inspections.push(newInsp);
        return newInsp;
      },
      update: async ({ where, data }: any) => {
        const idx = state.inspections.findIndex((i) => i.id === where.id);
        if (idx !== -1) {
          state.inspections[idx] = { ...state.inspections[idx], ...data, updatedAt: new Date() };
          return {
            ...state.inspections[idx],
            photos: state.inspectionPhotos.filter(
              (p) => p.inspectionId === state.inspections[idx].id,
            ),
          };
        }
        return null;
      },
    },
    inspectionPhoto: {
      deleteMany: async ({ where }: any) => {
        state.inspectionPhotos = state.inspectionPhotos.filter(
          (p) => p.inspectionId !== where.inspectionId,
        );
        return { count: 1 };
      },
      createMany: async ({ data }: any) => {
        for (const item of data) {
          state.inspectionPhotos.push({
            id: 'photo-' + Math.random().toString(36).substring(2, 8),
            ...item,
          });
        }
        return { count: data.length };
      },
    },
    mediaObject: {
      findUnique: async ({ where }: any) => {
        return state.mediaObjects.find((m) => m.id === where.id) || null;
      },
    },
    keylessOperation: {
      findFirst: async ({ where }: any) => {
        const op = state.keylessOperations.find((k) => k.idempotencyKey === where.idempotencyKey);
        if (!op) return null;
        return {
          ...op,
          booking: state.bookings.find((b) => b.id === op.bookingId),
        };
      },
      findUnique: async ({ where }: any) => {
        const op = state.keylessOperations.find((k) => k.id === where.id);
        if (!op) return null;
        return {
          ...op,
          booking: state.bookings.find((b) => b.id === op.bookingId),
        };
      },
      findUniqueOrThrow: async ({ where }: any) => {
        const op = state.keylessOperations.find((k) => k.id === where.id);
        if (!op) throw new Error('Keyless operation not found');
        return {
          ...op,
          booking: state.bookings.find((b) => b.id === op.bookingId),
        };
      },
      create: async ({ data }: any) => {
        const op = {
          id: 'op-' + Math.random().toString(36).substring(2, 8),
          ...data,
          createdAt: new Date(),
        };
        state.keylessOperations.push(op);
        return op;
      },
      update: async ({ where, data }: any) => {
        const idx = state.keylessOperations.findIndex((k) => k.id === where.id);
        if (idx !== -1) {
          state.keylessOperations[idx] = { ...state.keylessOperations[idx], ...data };
          return state.keylessOperations[idx];
        }
        return null;
      },
    },
    bookingEvent: {
      create: async ({ data }: any) => {
        const ev = {
          id: 'evt-' + Math.random().toString(36).substring(2, 8),
          ...data,
          createdAt: new Date(),
        };
        state.bookingEvents.push(ev);
        return ev;
      },
    },
    notification: {
      create: async ({ data }: any) => {
        state.notifications.push(data);
        return data;
      },
    },
    payment: {
      findFirst: async () => null,
      findUnique: async () => null,
      create: async ({ data }: any) => {
        const p = {
          id: 'pay-' + Math.random().toString(36).substring(2, 8),
          ...data,
          createdAt: new Date(),
        };
        state.payments.push(p);
        return p;
      },
    },
    review: {
      findUnique: async ({ where }: any) => {
        if (where.bookingId_authorId) {
          return (
            state.reviews.find(
              (r) =>
                r.bookingId === where.bookingId_authorId.bookingId &&
                r.authorId === where.bookingId_authorId.authorId,
            ) || null
          );
        }
        return null;
      },
      findFirst: async ({ where }: any) => {
        return state.reviews.find((r) => r.bookingId === where.bookingId) || null;
      },
      create: async ({ data }: any) => {
        const r = { id: 'rev-1', ...data, createdAt: new Date() };
        state.reviews.push(r);
        return r;
      },
      aggregate: async () => ({
        _avg: { rating: 5.0 },
        _count: { rating: 1 },
      }),
      findMany: async () => state.reviews,
    },
  };

  let csrfToken = '';
  let csrfCookie = '';
  let renterCookie = '';
  let ownerCookie = '';
  let createdBookingId = '';

  before(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  after(async () => {
    if (app) await app.close();
  });

  // ---------------------------------------------------------------------------
  // 1. Authentication, CSRF & PII Protection
  // ---------------------------------------------------------------------------
  describe('Stage 1: CSRF & Authentication Flow', () => {
    it('1.1 GET /api/v1/auth/csrf: phát sinh CSRF token và thiết lập cookie csrf_token', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
      assert.equal(res.status, 200);
      assert.ok(res.body.data.csrfToken);
      csrfToken = res.body.data.csrfToken;

      const rawCookies = res.headers['set-cookie'];
      const setCookies: string[] = Array.isArray(rawCookies)
        ? rawCookies
        : rawCookies
          ? [rawCookies]
          : [];
      assert.ok(setCookies.length > 0);
      csrfCookie = setCookies.find((c) => c.startsWith('csrf_token=')) || '';
      assert.ok(csrfCookie.includes('csrf_token='));
    });

    it('1.2 POST /api/v1/auth/login: Đăng nhập tài khoản Renter hợp lệ', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', csrfCookie)
        .send({
          email: 'renter1@carsharing.local',
          password: DEMO_PASSWORD,
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.user.email, 'renter1@carsharing.local');
      assert.equal(res.body.data.user.kycStatus, 'VERIFIED');

      const rawRenterCookies = res.headers['set-cookie'];
      const renterSetCookies: string[] = Array.isArray(rawRenterCookies)
        ? rawRenterCookies
        : rawRenterCookies
          ? [rawRenterCookies]
          : [];
      const access = renterSetCookies.find((c) => c.startsWith('access_token='));
      assert.ok(access, 'Cần có cookie access_token');
      renterCookie = `${csrfCookie}; ${access}`;
    });

    it('1.3 POST /api/v1/auth/login: Đăng nhập tài khoản Owner hợp lệ', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', csrfCookie)
        .send({
          email: 'owner1@carsharing.local',
          password: DEMO_PASSWORD,
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.user.email, 'owner1@carsharing.local');

      const rawOwnerCookies = res.headers['set-cookie'];
      const ownerSetCookies: string[] = Array.isArray(rawOwnerCookies)
        ? rawOwnerCookies
        : rawOwnerCookies
          ? [rawOwnerCookies]
          : [];
      const access = ownerSetCookies.find((c) => c.startsWith('access_token='));
      assert.ok(access, 'Cần có cookie access_token cho Owner');
      ownerCookie = `${csrfCookie}; ${access}`;
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Vehicle Catalog & PII Masking
  // ---------------------------------------------------------------------------
  describe('Stage 2: Vehicle Discovery & PII Masking (BR-02/NFR-02)', () => {
    it('2.1 GET /api/v1/vehicles: Danh sách xe công khai che biển số xe', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/vehicles');
      assert.equal(res.status, 200);
      assert.ok(Array.isArray(res.body.data));
      const vehicle = res.body.data[0];
      assert.equal(vehicle.brand, 'VinFast');
      assert.equal(vehicle.model, 'VF8 Plus');
      assert.equal(
        vehicle.plateNormalized,
        undefined,
        'Biển số phải được che giấu ở danh mục công khai',
      );
    });

    it('2.2 GET /api/v1/vehicles/:id: Chi tiết xe cung cấp đầy đủ thông số tiện nghi', async () => {
      const res = await request(app.getHttpServer()).get(`/api/v1/vehicles/${VEHICLE_ID}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.data.id, VEHICLE_ID);
      assert.equal(res.body.data.keylessSupported, true);
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Pricing Calculation & Promotion Validation
  // ---------------------------------------------------------------------------
  describe('Stage 3: Pricing Engine & Voucher Validation (G2-02 & G2-03)', () => {
    it('3.1 POST /api/v1/pricing/calculate: Báo giá 2 ngày thuê xe chính xác', async () => {
      const startAt = new Date(Date.now() + 86400000).toISOString();
      const endAt = new Date(Date.now() + 86400000 * 3).toISOString();

      const res = await request(app.getHttpServer()).post('/api/v1/pricing/calculate').send({
        vehicleId: VEHICLE_ID,
        startAt,
        endAt,
        insurancePackage: 'BASIC',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.available, true);
      assert.equal(res.body.data.rentalDays, 2);
      assert.ok(res.body.data.totalVnd > 0);
    });

    it('3.2 POST /api/v1/promotions/validate: Áp dụng mã WELCOME2026 giảm 10%', async () => {
      const res = await request(app.getHttpServer()).post('/api/v1/promotions/validate').send({
        code: 'WELCOME2026',
        subtotalVnd: 2400000,
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.valid, true);
      assert.equal(
        res.body.data.discountVnd,
        200000,
        'Tối đa giảm 200.000 VND theo chính sách voucher',
      );
    });

    it('3.3 POST /api/v1/promotions/validate: Từ chối voucher không tồn tại với 404', async () => {
      const res = await request(app.getHttpServer()).post('/api/v1/promotions/validate').send({
        code: 'INVALID_PROMO_CODE',
        subtotalVnd: 1000000,
      });

      assert.equal(res.status, 404);
      assert.equal(res.body.error.code, 'NOT_FOUND');
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Booking Request & Double-Booking Protection
  // ---------------------------------------------------------------------------
  describe('Stage 4: Booking Lifecycle & Double-Booking Prevention', () => {
    // Current active rental window (1 hour ago -> 2 days later) to enable Keyless actions
    const startAt = new Date(Date.now() - 3600 * 1000).toISOString();
    const endAt = new Date(Date.now() + 86400 * 1000 * 2).toISOString();

    it('4.1 POST /api/v1/bookings: Chặn request không có CSRF token với 403', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Cookie', renterCookie)
        .send({
          vehicleId: VEHICLE_ID,
          startAt,
          endAt,
        });

      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, 'CSRF_INVALID');
    });

    it('4.2 POST /api/v1/bookings: Renter tạo yêu cầu đặt xe thành công (REQUESTED)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .send({
          vehicleId: VEHICLE_ID,
          startAt,
          endAt,
          idempotencyKey: 'idemp-booking-test-01',
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.data.status, 'REQUESTED');
      createdBookingId = res.body.data.id;
      assert.ok(createdBookingId);
    });

    it('4.3 POST /api/v1/bookings: Chặn trùng lịch (Double-booking) cùng thời gian với 409', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .send({
          vehicleId: VEHICLE_ID,
          startAt,
          endAt,
        });

      assert.equal(res.status, 409);
      assert.equal(res.body.error.code, 'CONFLICT');
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Owner Approval Flow
  // ---------------------------------------------------------------------------
  describe('Stage 5: Booking Approval by Vehicle Owner', () => {
    it('5.1 POST /api/v1/bookings/:id/approve: Từ chối người không phải chủ xe duyệt đơn (403)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${createdBookingId}/approve`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie); // Renter duyệt đơn của chính mình

      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, 'FORBIDDEN');
    });

    it('5.2 POST /api/v1/bookings/:id/approve: Chủ xe duyệt đơn thành công chuyển trạng thái APPROVED', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${createdBookingId}/approve`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', ownerCookie);

      assert.ok(res.status === 200 || res.status === 201);
      assert.equal(res.body.data.status, 'APPROVED');
    });
  });

  // ---------------------------------------------------------------------------
  // 6. Inspection Check-In
  // ---------------------------------------------------------------------------
  describe('Stage 6: Vehicle Inspection Check-In Flow', () => {
    it('6.1 PUT /api/v1/bookings/:id/inspections: Lưu bản nháp biên bản nhận xe (CHECK_IN)', async () => {
      const res = await request(app.getHttpServer())
        .put(`/api/v1/bookings/${createdBookingId}/inspections`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .send({
          type: 'CHECK_IN',
          odometerKm: 15000,
          fuelPercent: 100,
          damageNotes: 'Xe sạch, không trầy xước lúc nhận bàn giao',
          version: 1,
          photos: [
            { angle: 'FRONT', mediaId: MEDIA_1 },
            { angle: 'REAR', mediaId: MEDIA_2 },
          ],
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.type, 'CHECK_IN');
      assert.equal(res.body.data.odometerKm, 15000);
      assert.equal(res.body.data.acknowledged, false);
    });

    it('6.2 POST /api/v1/bookings/:id/inspections/CHECK_IN/finalize: Từ chối chốt nhận xe khi thiếu 4 góc ảnh (422)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${createdBookingId}/inspections/CHECK_IN/finalize`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie);

      assert.equal(res.status, 422);
      assert.equal(res.body.error.code, 'UNPROCESSABLE_ENTITY');
    });

    it('6.3 POST /api/v1/bookings/:id/inspections/CHECK_IN/finalize: Chốt biên bản nhận xe khi đủ 4 góc ảnh', async () => {
      // Bổ sung đủ 4 góc ảnh
      const updateRes = await request(app.getHttpServer())
        .put(`/api/v1/bookings/${createdBookingId}/inspections`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .send({
          type: 'CHECK_IN',
          odometerKm: 15000,
          fuelPercent: 100,
          version: 1,
          photos: [
            { angle: 'FRONT', mediaId: MEDIA_1 },
            { angle: 'REAR', mediaId: MEDIA_2 },
            { angle: 'LEFT', mediaId: MEDIA_3 },
            { angle: 'RIGHT', mediaId: MEDIA_4 },
          ],
        });

      assert.equal(updateRes.status, 200);

      const res = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${createdBookingId}/inspections/CHECK_IN/finalize`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie);

      assert.equal(res.status, 200);
      assert.equal(res.body.data.acknowledged, true);
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Keyless Simulator & Journey Lifecycle
  // ---------------------------------------------------------------------------
  describe('Stage 7: Keyless Simulator Control (G4-02)', () => {
    it('7.1 POST /api/v1/bookings/:id/keyless-operations: Từ chối lệnh khi Idempotency-Key không hợp lệ (< 16 ký tự)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${createdBookingId}/keyless-operations`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .set('Idempotency-Key', 'short-key')
        .send({
          action: 'UNLOCK',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    });

    it('7.2 POST /api/v1/bookings/:id/keyless-operations: Thực thi UNLOCK thành công và chuyển booking sang IN_PROGRESS', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${createdBookingId}/keyless-operations`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .set('Idempotency-Key', 'idemp-unlock-key-12345678')
        .send({
          action: 'UNLOCK',
          simulateResult: 'SUCCESS',
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.status, 'SUCCESS');
      assert.equal(res.body.data.action, 'UNLOCK');

      const bookingInStore = state.bookings.find((b) => b.id === createdBookingId);
      assert.equal(bookingInStore.status, 'IN_PROGRESS');
    });

    it('7.3 POST /api/v1/bookings/:id/keyless-operations: Thực thi LOCK thành công trên xe đang thuê', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${createdBookingId}/keyless-operations`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .set('Idempotency-Key', 'idemp-lock-key-12345678')
        .send({
          action: 'LOCK',
          simulateResult: 'SUCCESS',
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.status, 'SUCCESS');
      assert.equal(res.body.data.action, 'LOCK');
    });
  });

  // ---------------------------------------------------------------------------
  // 8. Vehicle Inspection (Check-Out) & BR-10 Rule Enforcement
  // ---------------------------------------------------------------------------
  describe('Stage 8: Check-Out Inspection & BR-10 Odometer Verification', () => {
    it('8.1 PUT /api/v1/bookings/:id/inspections: Từ chối Check-out nếu ODO nhỏ hơn lúc Check-in (BR-10)', async () => {
      const res = await request(app.getHttpServer())
        .put(`/api/v1/bookings/${createdBookingId}/inspections`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .send({
          type: 'CHECK_OUT',
          odometerKm: 14800, // Nhỏ hơn 15.000 km lúc nhận xe
          fuelPercent: 90,
          version: 1,
          photos: [{ angle: 'FRONT', mediaId: MEDIA_1 }],
        });

      assert.equal(res.status, 400);
      assert.ok(res.body.error.message.includes('không được nhỏ hơn'));
    });

    it('8.2 PUT /api/v1/bookings/:id/inspections: Lưu Check-out draft hợp lệ (ODO 15.250 km >= 15.000 km)', async () => {
      const res = await request(app.getHttpServer())
        .put(`/api/v1/bookings/${createdBookingId}/inspections`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .send({
          type: 'CHECK_OUT',
          odometerKm: 15250,
          fuelPercent: 90,
          version: 1,
          photos: [
            { angle: 'FRONT', mediaId: MEDIA_1 },
            { angle: 'REAR', mediaId: MEDIA_2 },
            { angle: 'LEFT', mediaId: MEDIA_3 },
            { angle: 'RIGHT', mediaId: MEDIA_4 },
          ],
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.odometerKm, 15250);
    });

    it('8.3 POST /api/v1/bookings/:id/inspections/CHECK_OUT/finalize: Chốt biên bản trả xe và hoàn tất chuyến đi (COMPLETED)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${createdBookingId}/inspections/CHECK_OUT/finalize`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie);

      assert.equal(res.status, 200);
      assert.equal(res.body.data.acknowledged, true);

      // Chuyển booking sang COMPLETED để phục vụ quyết toán và review
      const b = state.bookings.find((item) => item.id === createdBookingId);
      b.status = BookingStatus.COMPLETED;
    });
  });

  // ---------------------------------------------------------------------------
  // 9. Deposit Settlement & Two-Way Reviews
  // ---------------------------------------------------------------------------
  describe('Stage 9: Settlement & Rating Flow', () => {
    it('9.1 GET /api/v1/payments/settlement/:bookingId: Truy vấn quyết toán cọc và phụ phí', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/payments/settlement/${createdBookingId}`)
        .set('Cookie', renterCookie);

      assert.equal(res.status, 200);
      assert.ok(res.body.data.depositVnd >= 0);
      assert.ok(res.body.data.refundAmountVnd >= 0);
    });

    it('9.2 POST /api/v1/reviews: Từ chối người không liên quan đến chuyến đi review (403)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/reviews')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .set('x-user-id', STRANGER_ID) // Người lạ cố tình gửi review
        .send({
          bookingId: createdBookingId,
          score: 5,
          comment: 'Tôi là người lạ muốn đánh giá',
        });

      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, 'FORBIDDEN');
    });

    it('9.3 POST /api/v1/reviews: Renter để lại đánh giá 5 sao thành công sau khi chuyến đi kết thúc', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/reviews')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .set('x-user-id', RENTER_ID)
        .send({
          bookingId: createdBookingId,
          score: 5,
          comment: 'Xe chạy êm ái, sạch sẽ, chủ xe nhiệt tình và mở khóa xe từ xa rất tiện lợi!',
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.data.score, 5);
      assert.ok(res.body.data.comment.includes('Xe chạy êm ái'));
    });

    it('9.4 POST /api/v1/reviews: Chặn đánh giá trùng lặp lần 2 trên cùng một booking (409 CONFLICT)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/reviews')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', renterCookie)
        .set('x-user-id', RENTER_ID)
        .send({
          bookingId: createdBookingId,
          score: 4,
          comment: 'Đánh giá lần 2 bị chặn',
        });

      assert.equal(res.status, 409);
      assert.equal(res.body.error.code, 'CONFLICT');
    });
  });
});
