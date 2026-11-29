import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingStatus } from '@prisma/client';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tạo yêu cầu đặt xe (REQUESTED) với kiểm tra chồng lịch và idempotency
   */
  async createBooking(renterId: string, dto: CreateBookingDto) {
    const { vehicleId, startAt, endAt, idempotencyKey } = dto;
    const startDate = new Date(startAt);
    const endDate = new Date(endAt);

    if (endDate <= startDate) {
      throw new BadRequestException('Thời gian trả xe phải sau thời gian nhận xe!');
    }

    // 1. Kiểm tra xe tồn tại
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
    });
    if (!vehicle) {
      throw new NotFoundException('Xe không tồn tại');
    }

    // 2. Chặn chủ xe tự thuê xe của chính mình
    if (vehicle.ownerId === renterId) {
      throw new ForbiddenException('Chủ xe không được phép tự thuê xe của chính mình!');
    }

    // 3. Kiểm tra KYC của người thuê (Scenario: Thuê khi chưa đạt KYC)
    const renter = await this.prisma.user.findUnique({
      where: { id: renterId },
      select: { kycStatus: true },
    });
    if (!renter || renter.kycStatus !== 'VERIFIED') {
      throw new ForbiddenException('Tài khoản chưa hoàn tất xác thực bằng lái (KYC) để đặt xe!');
    }

    // 4. Scenario: Request lặp (Idempotency Key)
    if (idempotencyKey) {
      const existingRecord = await this.prisma.booking.findFirst({
        where: {
          renterId,
          vehicleId,
          startAt: startDate,
          endAt: endDate,
        },
      });
      if (existingRecord) {
        return existingRecord; // Trả về đơn cũ thay vì tạo đơn trùng lặp
      }
    }

    // 5. Scenario: Đặt xe trùng lịch (Double-booking prevention)
    const overlappingBooking = await this.prisma.booking.findFirst({
      where: {
        vehicleId,
        status: {
          in: [BookingStatus.REQUESTED, BookingStatus.APPROVED, BookingStatus.IN_PROGRESS],
        },
        OR: [
          {
            startAt: { lte: startDate },
            endAt: { gte: startDate },
          },
          {
            startAt: { lte: endDate },
            endAt: { gte: endDate },
          },
          {
            startAt: { gte: startDate },
            endAt: { lte: endDate },
          },
        ],
      },
    });

    if (overlappingBooking) {
      throw new ConflictException('Xe đã bị giữ lịch trong khoảng thời gian được yêu cầu!');
    }

    // 6. Tạo booking mới với trạng thái REQUESTED và snapshot chiết tính
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24); // Hết hạn sau 24h nếu chủ xe không duyệt

    const days = Math.max(
      1,
      Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)),
    );
    const subtotal = vehicle.pricePerDayVnd * BigInt(days);
    const serviceFee = (subtotal * BigInt(10)) / BigInt(100);
    const deposit = BigInt(5000000);
    const total = subtotal + serviceFee + deposit;

    const booking = await this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.create({
        data: {
          vehicleId,
          renterId,
          ownerId: vehicle.ownerId,
          startAt: startDate,
          endAt: endDate,
          status: BookingStatus.REQUESTED,
          requestExpiresAt: expiresAt,
        },
      });

      await tx.pricingSnapshot.create({
        data: {
          bookingId: b.id,
          currency: 'VND',
          pricePerDayVnd: vehicle.pricePerDayVnd,
          rentalDays: days,
          subtotalVnd: subtotal,
          serviceFeeVnd: serviceFee,
          depositVnd: deposit,
          totalVnd: total,
          pricingVersion: 'daily-v1',
        },
      });

      return b;
    });

    return booking;
  }

  /**
   * Chủ xe duyệt yêu cầu thuê xe (CONFIRMED)
   */
  async approveBooking(actorId: string, bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vehicle: true },
    });
    if (!booking) throw new NotFoundException('Booking không tồn tại');

    // Scenario: Sai người xử lý (Chỉ chủ xe hoặc Admin mới được duyệt)
    const user = await this.prisma.user.findUnique({ where: { id: actorId } });
    const isOwner = booking.vehicle.ownerId === actorId || booking.ownerId === actorId;
    const isAdmin = Boolean(user?.emailNormalized?.includes('admin'));

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException('Bạn không phải chủ xe, không có quyền duyệt yêu cầu này!');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.APPROVED },
      });

      await tx.bookingEvent.create({
        data: {
          bookingId,
          actorId,
          eventType: 'BOOKING_APPROVED',
          reason: 'Chủ xe đã duyệt yêu cầu thuê xe',
        },
      });

      return b;
    });

    return updated;
  }

  /**
   * Chủ xe từ chối yêu cầu thuê xe (REJECTED)
   */
  async rejectBooking(actorId: string, bookingId: string, reason?: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vehicle: true },
    });
    if (!booking) throw new NotFoundException('Booking không tồn tại');

    const user = await this.prisma.user.findUnique({ where: { id: actorId } });
    const isOwner = booking.vehicle.ownerId === actorId || booking.ownerId === actorId;
    const isAdmin = Boolean(user?.emailNormalized?.includes('admin'));

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException('Bạn không phải chủ xe, không có quyền từ chối yêu cầu này!');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.REJECTED, reason: reason || 'Chủ xe bận lịch' },
      });

      await tx.bookingEvent.create({
        data: {
          bookingId,
          actorId,
          eventType: 'BOOKING_REJECTED',
          reason: reason || 'Chủ xe từ chối yêu cầu',
        },
      });

      return b;
    });

    return updated;
  }

  /**
   * Khách thuê hoặc chủ xe hủy đơn đặt xe (CANCELLED)
   */
  async cancelBooking(actorId: string, bookingId: string, reason?: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vehicle: true, pricingSnapshot: true },
    });
    if (!booking) throw new NotFoundException('Booking không tồn tại');

    const isRenter = booking.renterId === actorId;
    const isOwner = booking.vehicle.ownerId === actorId || booking.ownerId === actorId;
    if (!isRenter && !isOwner) {
      throw new ForbiddenException('Bạn không có quyền hủy chuyến đi này!');
    }

    if (booking.status === BookingStatus.COMPLETED || booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('Không thể hủy chuyến đi đã hoàn thành hoặc đã hủy trước đó!');
    }

    const updated = await this.prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.CANCELLED,
        reason: reason || 'Khách hủy chuyến',
      },
      include: {
        vehicle: true,
        pricingSnapshot: true,
      },
    });

    return {
      ...updated,
      vehicle: updated.vehicle
        ? {
            ...updated.vehicle,
            pricePerDayVnd: Number(updated.vehicle.pricePerDayVnd),
          }
        : null,
      pricingSnapshot: updated.pricingSnapshot
        ? {
            ...updated.pricingSnapshot,
            pricePerDayVnd: Number(updated.pricingSnapshot.pricePerDayVnd),
            subtotalVnd: Number(updated.pricingSnapshot.subtotalVnd),
            serviceFeeVnd: Number(updated.pricingSnapshot.serviceFeeVnd),
            depositVnd: Number(updated.pricingSnapshot.depositVnd),
            totalVnd: Number(updated.pricingSnapshot.totalVnd),
          }
        : null,
    };
  }

  /**
   * Hoàn tất chuyến đi (COMPLETED)
   */
  async completeBooking(actorId: string, bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vehicle: true, pricingSnapshot: true },
    });
    if (!booking) throw new NotFoundException('Booking không tồn tại');

    const isRenter = booking.renterId === actorId;
    const isOwner = booking.vehicle.ownerId === actorId || booking.ownerId === actorId;
    if (!isRenter && !isOwner) {
      throw new ForbiddenException('Bạn không có quyền thao tác trên chuyến đi này!');
    }

    const updated = await this.prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.COMPLETED,
        completedAt: new Date(),
      },
      include: {
        vehicle: true,
        pricingSnapshot: true,
      },
    });

    return {
      ...updated,
      vehicle: updated.vehicle
        ? {
            ...updated.vehicle,
            pricePerDayVnd: Number(updated.vehicle.pricePerDayVnd),
          }
        : null,
      pricingSnapshot: updated.pricingSnapshot
        ? {
            ...updated.pricingSnapshot,
            pricePerDayVnd: Number(updated.pricingSnapshot.pricePerDayVnd),
            subtotalVnd: Number(updated.pricingSnapshot.subtotalVnd),
            serviceFeeVnd: Number(updated.pricingSnapshot.serviceFeeVnd),
            depositVnd: Number(updated.pricingSnapshot.depositVnd),
            totalVnd: Number(updated.pricingSnapshot.totalVnd),
          }
        : null,
    };
  }

  /**
   * Danh sách các đơn đặt xe (hỗ trợ phân hệ renter và owner)
   */
  async listBookings(
    userId?: string,
    perspective?: 'renter' | 'owner',
    status?: BookingStatus,
  ) {
    const where: any = {};

    if (userId) {
      if (perspective === 'owner') {
        where.ownerId = userId;
      } else {
        where.renterId = userId;
      }
    } else {
      // Demo fallback: nếu chưa đăng nhập, hiển thị đơn demo của renter1 hoặc owner1
      if (perspective === 'owner') {
        where.ownerId = '00000000-0000-0000-0000-000000000001';
      } else {
        where.renterId = '00000000-0000-0000-0000-000000000003';
      }
    }

    if (status) {
      where.status = status;
    }

    const bookings = await this.prisma.booking.findMany({
      where,
      include: {
        vehicle: true,
        pricingSnapshot: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return {
      data: bookings.map((b) => ({
        ...b,
        vehicle: b.vehicle
          ? {
              ...b.vehicle,
              pricePerDayVnd: Number(b.vehicle.pricePerDayVnd),
            }
          : null,
        pricingSnapshot: b.pricingSnapshot
          ? {
              ...b.pricingSnapshot,
              pricePerDayVnd: Number(b.pricingSnapshot.pricePerDayVnd),
              subtotalVnd: Number(b.pricingSnapshot.subtotalVnd),
              serviceFeeVnd: Number(b.pricingSnapshot.serviceFeeVnd),
              depositVnd: Number(b.pricingSnapshot.depositVnd),
              totalVnd: Number(b.pricingSnapshot.totalVnd),
            }
          : null,
      })),
      meta: {
        total: bookings.length,
      },
    };
  }

  async getBookingById(bookingId: string, actorId?: string) {
    let booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: true,
        renter: true,
        pricingSnapshot: true,
        payments: true,
      },
    });
    if (!booking) throw new NotFoundException('Booking không tồn tại');

    // Tự động khởi tạo pricingSnapshot nếu thiếu (cho các đơn cũ)
    if (!booking.pricingSnapshot && booking.vehicle) {
      const days = Math.max(
        1,
        Math.ceil((booking.endAt.getTime() - booking.startAt.getTime()) / (1000 * 60 * 60 * 24)),
      );
      const subtotal = booking.vehicle.pricePerDayVnd * BigInt(days);
      const serviceFee = (subtotal * BigInt(10)) / BigInt(100);
      const deposit = BigInt(5000000);
      const total = subtotal + serviceFee + deposit;

      const createdSnapshot = await this.prisma.pricingSnapshot.create({
        data: {
          bookingId: booking.id,
          currency: 'VND',
          pricePerDayVnd: booking.vehicle.pricePerDayVnd,
          rentalDays: days,
          subtotalVnd: subtotal,
          serviceFeeVnd: serviceFee,
          depositVnd: deposit,
          totalVnd: total,
          pricingVersion: 'daily-v1',
        },
      });
      booking = { ...booking, pricingSnapshot: createdSnapshot };
    }

    // BR-02 & NFR-02: PII Masking - Che giấu biển số và địa chỉ chi tiết cho đến khi booking được duyệt
    const canSeePrivate =
      booking.status === BookingStatus.APPROVED ||
      booking.status === BookingStatus.IN_PROGRESS ||
      booking.status === BookingStatus.COMPLETED ||
      (actorId ? booking.ownerId === actorId || booking.vehicle.ownerId === actorId : false);

    return {
      ...booking,
      vehicle: booking.vehicle
        ? {
            ...booking.vehicle,
            pricePerDayVnd: Number(booking.vehicle.pricePerDayVnd),
            plateNormalized: canSeePrivate ? booking.vehicle.plateNormalized : null,
            pickupAddress: canSeePrivate ? booking.vehicle.pickupAddress : null,
          }
        : null,
      pricingSnapshot: booking.pricingSnapshot
        ? {
            ...booking.pricingSnapshot,
            pricePerDayVnd: Number(booking.pricingSnapshot.pricePerDayVnd),
            subtotalVnd: Number(booking.pricingSnapshot.subtotalVnd),
            serviceFeeVnd: Number(booking.pricingSnapshot.serviceFeeVnd),
            depositVnd: Number(booking.pricingSnapshot.depositVnd),
            totalVnd: Number(booking.pricingSnapshot.totalVnd),
          }
        : null,
    };
  }
}
