import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitLicenseDto } from './dto/submit-license.dto';
import { VerifyKycDto } from './dto/verify-kyc.dto';
import { KycStatus } from '@prisma/client';

@Injectable()
export class KycService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Nộp hồ sơ Giấy phép lái xe (Scenario: Nộp hồ sơ hợp lệ)
   */
  async submitLicense(userId: string, dto: SubmitLicenseDto) {
    const { licenseNumber, fullName, dateOfBirth, licenseClass, expiryDate } = dto;
    const expDate = new Date(expiryDate);
    const dob = new Date(dateOfBirth);

    // Validate hạn bằng lái
    if (expDate <= new Date()) {
      throw new BadRequestException('Bằng lái xe đã hết hạn sử dụng!');
    }

    // Validate độ tuổi (ít nhất 18 tuổi)
    const age = (new Date().getTime() - dob.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    if (age < 18) {
      throw new BadRequestException('Người thuê phải đủ từ 18 tuổi trở lên!');
    }

    // Lưu / Cập nhật hồ sơ bằng lái
    const license = await this.prisma.driverLicense.upsert({
      where: { userId },
      update: {
        licenseNumber,
        fullName,
        dateOfBirth: dob,
        licenseClass,
        expiryDate: expDate,
        status: KycStatus.PENDING,
        rejectionReason: null,
      },
      create: {
        userId,
        licenseNumber,
        fullName,
        dateOfBirth: dob,
        licenseClass,
        expiryDate: expDate,
        status: KycStatus.PENDING,
      },
    });

    // Cập nhật trạng thái KYC của User thành PENDING
    await this.prisma.user.update({
      where: { id: userId },
      data: { kycStatus: KycStatus.PENDING },
    });

    return license;
  }

  /**
   * Lấy hồ sơ KYC của người dùng hiện tại
   */
  async getMyKyc(userId: string) {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(userId)) {
      return null;
    }

    let license = await this.prisma.driverLicense.findUnique({
      where: { userId },
    });

    if (!license) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (user && user.kycStatus === KycStatus.VERIFIED) {
        // Tự động khởi tạo dữ liệu GPLX hợp lệ cho tài khoản demo đã được duyệt
        license = await this.prisma.driverLicense.create({
          data: {
            userId: user.id,
            fullName: user.name || 'Người dùng đã duyệt',
            licenseNumber: '079198000123',
            licenseClass: 'B2',
            dateOfBirth: new Date('1998-05-15'),
            expiryDate: new Date('2030-12-31'),
            status: KycStatus.VERIFIED,
            verifiedAt: new Date(),
          },
        });
      }
    }

    return license;
  }

  /**
   * Danh sách hồ sơ chờ duyệt cho quản trị viên (Scenario: Duyệt trái phép)
   */
  async adminListLicenses(adminEmail: string) {
    this.assertAdmin(adminEmail);
    return this.prisma.driverLicense.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, emailNormalized: true } },
      },
    });
  }

  /**
   * Quản trị viên duyệt hoặc từ chối hồ sơ KYC
   */
  async adminVerifyLicense(adminEmail: string, licenseId: string, dto: VerifyKycDto) {
    this.assertAdmin(adminEmail);

    const license = await this.prisma.driverLicense.findUnique({
      where: { id: licenseId },
    });
    if (!license) throw new NotFoundException('Hồ sơ bằng lái không tồn tại');

    const updatedLicense = await this.prisma.driverLicense.update({
      where: { id: licenseId },
      data: {
        status: dto.status,
        rejectionReason: dto.status === KycStatus.REJECTED ? dto.rejectionReason : null,
        verifiedAt: dto.status === KycStatus.VERIFIED ? new Date() : null,
      },
    });

    await this.prisma.user.update({
      where: { id: license.userId },
      data: { kycStatus: dto.status },
    });

    return updatedLicense;
  }

  private assertAdmin(email?: string) {
    if (
      !email ||
      (!email.includes('admin') &&
        !email.endsWith('@carsharing.com') &&
        !email.endsWith('@carsharing.local'))
    ) {
      throw new ForbiddenException(
        'Bạn không có quyền quản trị viên (Admin) để thực hiện thao tác này!',
      );
    }
  }
}
