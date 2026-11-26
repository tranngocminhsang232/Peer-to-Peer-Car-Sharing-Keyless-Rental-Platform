import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { KycService } from './kyc.service';
import { KycStatus } from '@prisma/client';

describe('KycService (Unit) - M3-F05', () => {
  let service: KycService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      driverLicense: {
        upsert: async ({ create }: any) => ({
          id: 'lic-001',
          ...create,
          status: KycStatus.PENDING,
        }),
        findUnique: async () => null,
        findMany: async () => [],
        update: async ({ data }: any) => ({
          id: 'lic-001',
          ...data,
        }),
      },
      user: {
        update: async () => ({}),
      },
    };

    service = new KycService(mockPrisma as any);
  });

  describe('submitLicense validation', () => {
    it('1. nộp hồ sơ bằng lái hợp lệ chuyển trạng thái PENDING', async () => {
      const res = await service.submitLicense('u-100', {
        licenseNumber: '079198000123',
        fullName: 'NGUYEN VAN A',
        dateOfBirth: '1995-05-15',
        licenseClass: 'B2',
        expiryDate: '2030-12-31',
        frontImageId: 'm-1',
        backImageId: 'm-2',
      });

      assert.equal(res.id, 'lic-001');
      assert.equal(res.status, KycStatus.PENDING);
    });

    it('2. từ chối nộp bằng lái đã hết hạn', async () => {
      await assert.rejects(
        async () => {
          await service.submitLicense('u-100', {
            licenseNumber: '079198000123',
            fullName: 'NGUYEN VAN A',
            dateOfBirth: '1995-05-15',
            licenseClass: 'B2',
            expiryDate: '2020-01-01',
            frontImageId: 'm-1',
            backImageId: 'm-2',
          });
        },
        (err: any) => err instanceof BadRequestException,
      );
    });

    it('3. từ chối người chưa đủ 18 tuổi', async () => {
      await assert.rejects(
        async () => {
          await service.submitLicense('u-100', {
            licenseNumber: '079198000123',
            fullName: 'NGUYEN VAN A',
            dateOfBirth: '2015-05-15',
            licenseClass: 'B2',
            expiryDate: '2030-01-01',
            frontImageId: 'm-1',
            backImageId: 'm-2',
          });
        },
        (err: any) => err instanceof BadRequestException,
      );
    });
  });

  describe('admin verification authorization', () => {
    it('4. từ chối người không có quyền admin (Scenario: Duyệt trái phép)', async () => {
      await assert.rejects(
        async () => {
          await service.adminListLicenses('user@gmail.com');
        },
        (err: any) => err instanceof ForbiddenException,
      );
    });

    it('5. admin duyệt hồ sơ hợp lệ chuyển trạng thái VERIFIED', async () => {
      mockPrisma.driverLicense.findUnique = async () => ({
        id: 'lic-001',
        userId: 'u-100',
        status: KycStatus.PENDING,
      });

      const res = await service.adminVerifyLicense('admin@carsharing.com', 'lic-001', {
        status: KycStatus.VERIFIED,
      });

      assert.equal(res.status, KycStatus.VERIFIED);
    });
  });
});
