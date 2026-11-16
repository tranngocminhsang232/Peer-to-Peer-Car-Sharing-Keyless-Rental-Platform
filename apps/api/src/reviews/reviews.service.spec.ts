import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';

describe('ReviewsService (Unit) - M2-F07', () => {
  let service: ReviewsService;
  let mockPrisma: any;

  const mockBooking = {
    id: 'b-100',
    renterId: 'u-renter',
    vehicleId: 'v-100',
    status: 'COMPLETED',
    vehicle: {
      id: 'v-100',
      ownerId: 'u-owner',
    },
  };

  beforeEach(() => {
    mockPrisma = {
      booking: {
        findUnique: async () => null,
      },
      review: {
        findUnique: async () => null,
        findMany: async () => [],
        create: async () => null,
      },
      vehicle: {
        findUnique: async () => null,
      },
    };

    service = new ReviewsService(mockPrisma as any);
  });

  describe('createReview validation & persistence', () => {
    it('1. tạo review thành công khi booking COMPLETED và user là renter', async () => {
      mockPrisma.booking.findUnique = async () => mockBooking;
      mockPrisma.review.findUnique = async () => null;
      mockPrisma.review.create = async ({ data }: any) => ({
        id: 'rev-001',
        bookingId: data.bookingId,
        authorId: data.authorId,
        targetUserId: data.targetUserId,
        score: data.score,
        comment: data.comment,
        createdAt: new Date(),
        author: { name: 'Nguyen Van Renter' },
      });

      const result = await service.createReview('u-renter', {
        bookingId: 'b-100',
        score: 5,
        comment: 'Xe chay rat tot va tiet kiem!',
      });

      assert.equal(result.id, 'rev-001');
      assert.equal(result.score, 5);
      assert.equal(result.targetUserId, 'u-owner');
      assert.equal(result.authorName, 'Nguyen Van Renter');
    });

    it('2. từ chối khi booking chưa COMPLETED (Scenario: Đánh giá sớm)', async () => {
      mockPrisma.booking.findUnique = async () => ({
        ...mockBooking,
        status: 'ACTIVE',
      });

      await assert.rejects(
        async () => {
          await service.createReview('u-renter', {
            bookingId: 'b-100',
            score: 5,
            comment: 'Danh gia som khi chua tra xe',
          });
        },
        (err: any) => err instanceof BadRequestException
      );
    });

    it(
      '3. từ chối khi user không phải người tham gia chuyến (Scenario: Stranger review)',
      async () => {
      mockPrisma.booking.findUnique = async () => mockBooking;

      await assert.rejects(
        async () => {
          await service.createReview('u-stranger', {
            bookingId: 'b-100',
            score: 5,
            comment: 'Nguoi la khong the review',
          });
        },
        (err: any) => err instanceof ForbiddenException
      );
    });

    it('4. từ chối khi review bị trùng lặp (Scenario: Đánh giá trùng)', async () => {
      mockPrisma.booking.findUnique = async () => mockBooking;
      mockPrisma.review.findUnique = async () => ({ id: 'existing-rev' });

      await assert.rejects(
        async () => {
          await service.createReview('u-renter', {
            bookingId: 'b-100',
            score: 4,
            comment: 'Danh gia trung lap',
          });
        },
        (err: any) => err instanceof ConflictException
      );
    });

    it('5. báo lỗi 404 khi booking không tồn tại', async () => {
      mockPrisma.booking.findUnique = async () => null;

      await assert.rejects(
        async () => {
          await service.createReview('u-renter', {
            bookingId: 'invalid-id',
            score: 5,
            comment: 'Not found test',
          });
        },
        (err: any) => err instanceof NotFoundException
      );
    });
  });

  describe('getVehicleReviews', () => {
    it('6. trả về thống kê số sao trung bình và danh sách review của xe', async () => {
      mockPrisma.vehicle.findUnique = async () => ({ id: 'v-100' });
      mockPrisma.review.findMany = async () => [
        {
          id: 'rev-1',
          bookingId: 'b-100',
          authorId: 'u-1',
          targetUserId: 'u-owner',
          score: 5,
          comment: 'Tuyet voi!',
          createdAt: new Date(),
          author: { name: 'User 1' },
        },
        {
          id: 'rev-2',
          bookingId: 'b-101',
          authorId: 'u-2',
          targetUserId: 'u-owner',
          score: 4,
          comment: 'Kha on',
          createdAt: new Date(),
          author: { name: 'User 2' },
        },
      ];

      const res = await service.getVehicleReviews('v-100');
      assert.equal(res.vehicleId, 'v-100');
      assert.equal(res.totalReviews, 2);
      assert.equal(res.averageScore, 4.5);
      assert.equal(res.reviews.length, 2);
    });
  });
});
