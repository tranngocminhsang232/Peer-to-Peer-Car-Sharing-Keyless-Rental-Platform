import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { BookingStatus } from '@prisma/client';

describe('BookingsService (Unit) - M2-F03', () => {
  let service: BookingsService;
  let mockPrisma: any;

  const mockVehicle = {
    id: 'v-100',
    ownerId: 'u-owner',
  };

  beforeEach(() => {
    mockPrisma = {
      vehicle: {
        findUnique: async () => mockVehicle,
      },
      user: {
        findUnique: async () => ({ id: 'u-renter', kycStatus: 'VERIFIED' }),
      },
      booking: {
        findFirst: async () => null,
        findUnique: async () => null,
        create: async ({ data }: any) => ({
          id: 'b-001',
          ...data,
          createdAt: new Date(),
        }),
        update: async ({ data }: any) => ({
          id: 'b-001',
          ...data,
        }),
      },
    };

    service = new BookingsService(mockPrisma as any);
  });

  describe('createBooking validation & double-booking prevention', () => {
    it('1. tạo booking thành công khi KYC verified và không trùng lịch', async () => {
      const res = await service.createBooking('u-renter', {
        vehicleId: 'v-100',
        startAt: '2026-12-01T08:00:00Z',
        endAt: '2026-12-03T18:00:00Z',
      });

      assert.equal(res.id, 'b-001');
      assert.equal(res.status, BookingStatus.REQUESTED);
    });

    it('2. từ chối đặt xe trùng lịch (Scenario: Đặt xe trùng lịch)', async () => {
      mockPrisma.booking.findFirst = async () => ({
        id: 'existing-overlap',
        status: BookingStatus.APPROVED,
      });

      await assert.rejects(
        async () => {
          await service.createBooking('u-renter', {
            vehicleId: 'v-100',
            startAt: '2026-12-01T08:00:00Z',
            endAt: '2026-12-03T18:00:00Z',
          });
        },
        (err: any) => err instanceof ConflictException,
      );
    });

    it('3. xử lý request lặp trả về cùng booking (Scenario: Request lặp)', async () => {
      mockPrisma.booking.findFirst = async () => ({
        id: 'existing-b-001',
        status: BookingStatus.REQUESTED,
      });

      const res = await service.createBooking('u-renter', {
        vehicleId: 'v-100',
        startAt: '2026-12-01T08:00:00Z',
        endAt: '2026-12-03T18:00:00Z',
        idempotencyKey: 'idem-key-12345678',
      });

      assert.equal(res.id, 'existing-b-001');
    });

    it('4. từ chối khi tài khoản chưa đạt KYC', async () => {
      mockPrisma.user.findUnique = async () => ({ id: 'u-renter', kycStatus: 'NONE' });

      await assert.rejects(
        async () => {
          await service.createBooking('u-renter', {
            vehicleId: 'v-100',
            startAt: '2026-12-01T08:00:00Z',
            endAt: '2026-12-03T18:00:00Z',
          });
        },
        (err: any) => err instanceof ForbiddenException,
      );
    });

    it('5. chặn chủ xe tự thuê xe của mình', async () => {
      await assert.rejects(
        async () => {
          await service.createBooking('u-owner', {
            vehicleId: 'v-100',
            startAt: '2026-12-01T08:00:00Z',
            endAt: '2026-12-03T18:00:00Z',
          });
        },
        (err: any) => err instanceof ForbiddenException,
      );
    });
  });

  describe('approveBooking state machine & actor check', () => {
    it('6. từ chối khi người duyệt không phải chủ xe (Scenario: Sai người xử lý)', async () => {
      mockPrisma.booking.findUnique = async () => ({
        id: 'b-001',
        vehicle: { ownerId: 'u-real-owner' },
      });

      await assert.rejects(
        async () => {
          await service.approveBooking('u-imposter', 'b-001');
        },
        (err: any) => err instanceof ForbiddenException,
      );
    });

    it('7. chủ xe duyệt thành công chuyển trạng thái CONFIRMED', async () => {
      mockPrisma.booking.findUnique = async () => ({
        id: 'b-001',
        vehicle: { ownerId: 'u-owner' },
      });

      const res = await service.approveBooking('u-owner', 'b-001');
      assert.equal(res.status, BookingStatus.APPROVED);
    });
  });
});
