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

    // 6. Tạo booking mới với trạng thái REQUESTED
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24); // Hết hạn sau 24h nếu chủ xe không duyệt

    const booking = await this.prisma.booking.create({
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

    // Scenario: Sai người xử lý (Chỉ chủ xe mới được duyệt)
    if (booking.vehicle.ownerId !== actorId) {
      throw new ForbiddenException('Bạn không phải chủ xe, không có quyền duyệt yêu cầu này!');
    }

    return this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.APPROVED },
    });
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

    if (booking.vehicle.ownerId !== actorId) {
      throw new ForbiddenException('Bạn không phải chủ xe, không có quyền từ chối yêu cầu này!');
    }

    return this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.REJECTED, reason: reason || 'Chủ xe bận lịch' },
    });
  }

  async getBookingById(bookingId: string, actorId?: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vehicle: true, renter: true },
    });
    if (!booking) throw new NotFoundException('Booking không tồn tại');

    // BR-02 & NFR-02: PII Masking - Che giấu biển số và địa chỉ chi tiết cho đến khi booking được duyệt
    const canSeePrivate =
      booking.status === BookingStatus.APPROVED ||
      booking.status === BookingStatus.IN_PROGRESS ||
      booking.status === BookingStatus.COMPLETED ||
      (actorId ? (booking.ownerId === actorId || booking.vehicle.ownerId === actorId) : false);

    return {
      ...booking,
      vehicle: {
        ...booking.vehicle,
        plateNormalized: canSeePrivate ? booking.vehicle.plateNormalized : null,
        pickupAddress: canSeePrivate ? booking.vehicle.pickupAddress : null,
      },
    };
  }
}
