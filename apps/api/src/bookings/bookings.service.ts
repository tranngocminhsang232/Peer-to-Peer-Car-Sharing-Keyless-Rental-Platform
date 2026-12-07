import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { closeBookingResources } from '../payments/booking-closure';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { QueryBookingsDto, BookingPerspective } from './dto/query-bookings.dto';
import { BookingResponseDto } from './dto/booking-response.dto';
import { InspectionType, KeylessOperationStatus } from '@prisma/client';

const PRICING_VERSION = 'daily-v1';
const MIN_RENTAL_HOURS = 1;
const HOUR_MS = 60 * 60 * 1000;
const REQUEST_EXPIRY_MINUTES = 15;

export function computeBookingHash(payload: {
  vehicleId: string;
  startAt: string;
  endAt: string;
  expectedTotalVnd: number | bigint;
  pricingVersion: string;
}): string {
  const canonical = JSON.stringify({
    endAt: new Date(payload.endAt).toISOString(),
    expectedTotalVnd: Number(payload.expectedTotalVnd),
    pricingVersion: payload.pricingVersion,
    startAt: new Date(payload.startAt).toISOString(),
    vehicleId: payload.vehicleId.toLowerCase(),
  });
  return createHash('sha256').update(canonical).digest('hex');
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
  ) {}

  async createBooking(
    actorId: string,
    idempotencyKey: string,
    dto: CreateBookingDto,
  ): Promise<{ isReplay: boolean; booking: BookingResponseDto }> {
    // 1. Validate Idempotency-Key header
    if (
      !idempotencyKey ||
      typeof idempotencyKey !== 'string' ||
      idempotencyKey.length < 16 ||
      idempotencyKey.length > 128
    ) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Header Idempotency-Key bắt buộc có độ dài từ 16 đến 128 ký tự',
      });
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(idempotencyKey)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Header Idempotency-Key chỉ được chứa ký tự chữ, số, gạch ngang và gạch dưới',
      });
    }

    // 2. Compute canonical hash
    const pricingVersion = dto.pricingVersion || PRICING_VERSION;
    const requestHash = computeBookingHash({
      vehicleId: dto.vehicleId,
      startAt: dto.startAt,
      endAt: dto.endAt,
      expectedTotalVnd: dto.expectedTotalVnd,
      pricingVersion,
    });

    // 3. Check for existing idempotency record (replay)
    const existingRecord = await this.prisma.idempotencyRecord.findUnique({
      where: {
        actorId_operation_key: {
          actorId,
          operation: 'CREATE_BOOKING',
          key: idempotencyKey,
        },
      },
      include: {
        booking: {
          include: {
            pricingSnapshot: true,
            vehicle: true,
            renter: { select: { id: true, name: true, phone: true } },
            owner: { select: { id: true, name: true, phone: true } },
          },
        },
      },
    });

    if (existingRecord) {
      if (existingRecord.requestHash === requestHash) {
        return {
          isReplay: true,
          booking: this.formatBookingResponse(existingRecord.booking, actorId),
        };
      } else {
        throw new ConflictException({
          code: 'IDEMPOTENCY_MISMATCH',
          message: 'Idempotency-Key này đã được sử dụng với thông tin đặt xe khác',
        });
      }
    }

    // 4. Validate Dates
    const start = new Date(dto.startAt);
    const end = new Date(dto.endAt);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Định dạng ngày không hợp lệ (yêu cầu chuẩn ISO 8601)',
      });
    }

    if (end <= start) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Thời điểm kết thúc (endAt) phải lớn hơn thời điểm bắt đầu (startAt)',
      });
    }

    const durationMs = end.getTime() - start.getTime();
    if (durationMs < MIN_RENTAL_HOURS * HOUR_MS) {
      throw new UnprocessableEntityException({
        code: 'INVALID_RENTAL_PERIOD',
        message: `Thời lượng thuê xe tối thiểu là ${MIN_RENTAL_HOURS} giờ`,
      });
    }

    // 5. Fetch vehicle & check self-booking
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: dto.vehicleId },
    });

    if (!vehicle || vehicle.status !== 'PUBLISHED') {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy xe hoặc xe chưa được công khai trên hệ thống',
      });
    }

    if (vehicle.ownerId === actorId) {
      throw new ForbiddenException({
        code: 'SELF_BOOKING_FORBIDDEN',
        message: 'Chủ xe không thể tự thuê xe của chính mình',
      });
    }

    const owner = await this.prisma.user.findUnique({
      where: { id: vehicle.ownerId },
      select: { kycStatus: true },
    });
    if (!owner || owner.kycStatus !== 'VERIFIED') {
      throw new ConflictException({
        code: 'OWNER_KYC_REQUIRED',
        message: 'Chủ xe chưa được xác thực KYC nên chưa thể nhận đơn thuê mới.',
      });
    }

    // 6. Recalculate quote and check price freshness & calendar availability
    const quote = await this.pricingService.calculateQuote({
      vehicleId: dto.vehicleId,
      startAt: dto.startAt,
      endAt: dto.endAt,
      insurancePackage: dto.insurancePackage,
      voucherCode: dto.voucherCode,
    });

    if (!quote.available) {
      throw new ConflictException({
        code: 'VEHICLE_UNAVAILABLE',
        message: quote.unavailableReason || 'Xe không khả dụng trong khung giờ được yêu cầu',
      });
    }

    if (Number(quote.totalVnd) !== Number(dto.expectedTotalVnd)) {
      throw new ConflictException({
        code: 'PRICE_CHANGED',
        message: `Biểu phí đã thay đổi: Tổng tiền tính lại là ${quote.totalVnd.toLocaleString('vi-VN')} VND (khác ${dto.expectedTotalVnd.toLocaleString('vi-VN')} VND dự kiến)`,
        details: { quote },
      });
    }

    // 7. Atomic transaction for Booking creation
    try {
      const createdBooking = await this.prisma.$transaction(async (tx) => {
        // Serialize checkout against the owner pausing this vehicle.
        const activeVehicle = await tx.vehicle.updateMany({
          where: { id: vehicle.id, status: 'PUBLISHED', owner: { kycStatus: 'VERIFIED' } },
          data: { version: { increment: 1 } },
        });
        if (activeVehicle.count !== 1) {
          throw new ConflictException({
            code: 'VEHICLE_UNAVAILABLE',
            message: 'Xe đã tạm ngừng nhận đặt xe mới.',
          });
        }
        // a. Create booking
        const booking = await tx.booking.create({
          data: {
            vehicleId: vehicle.id,
            renterId: actorId,
            ownerId: vehicle.ownerId,
            startAt: start,
            endAt: end,
            status: 'REQUESTED',
            requestExpiresAt: new Date(Date.now() + REQUEST_EXPIRY_MINUTES * 60 * 1000),
          },
        });

        // b. Create pricing snapshot
        await tx.pricingSnapshot.create({
          data: {
            bookingId: booking.id,
            currency: 'VND',
            pricePerDayVnd: BigInt(quote.pricePerDayVnd),
            rentalDays: quote.rentalDays,
            subtotalVnd: BigInt(quote.subtotalVnd),
            serviceFeeVnd: BigInt(quote.serviceFeeVnd),
            depositVnd: BigInt(quote.depositVnd),
            totalVnd: BigInt(quote.totalVnd),
            pricingVersion,
          },
        });

        // c. Hold calendar (GiST exclusion will trigger if concurrent overlap occurs)
        await tx.vehicleCalendar.create({
          data: {
            vehicleId: vehicle.id,
            bookingId: booking.id,
            kind: 'BOOKING',
            startAt: start,
            endAt: end,
          },
        });

        // d. Record voucher usage if applicable
        if (dto.voucherCode) {
          const promo = await tx.promotion.findUnique({
            where: { code: dto.voucherCode.trim().toUpperCase() },
          });
          if (promo) {
            await tx.promotionUsage.create({
              data: {
                promotionId: promo.id,
                userId: actorId,
                bookingId: booking.id,
                discountVnd: BigInt(quote.breakdown?.discountVnd || 0),
              },
            });

            await tx.promotion.update({
              where: { id: promo.id },
              data: { usedCount: { increment: 1 } },
            });
          }
        }

        // e. Create idempotency record
        await tx.idempotencyRecord.create({
          data: {
            actorId,
            operation: 'CREATE_BOOKING',
            key: idempotencyKey,
            requestHash,
            bookingId: booking.id,
          },
        });

        // f. Create booking event
        await tx.bookingEvent.create({
          data: {
            bookingId: booking.id,
            actorId,
            eventType: 'BOOKING_REQUESTED',
            fromStatus: null,
            toStatus: 'REQUESTED',
            reason: 'Yêu cầu đặt xe mới được gửi từ khách thuê',
          },
        });

        // The hold is private to the renter until payment succeeds.
        // PaymentsService sends the owner notification after confirmation.

        return booking;
      });

      // Fetch complete booking record
      const fullBooking = await this.prisma.booking.findUniqueOrThrow({
        where: { id: createdBooking.id },
        include: {
          pricingSnapshot: true,
          vehicle: true,
          renter: { select: { id: true, name: true, phone: true } },
          owner: { select: { id: true, name: true, phone: true } },
        },
      });

      return {
        isReplay: false,
        booking: this.formatBookingResponse(fullBooking, actorId),
      };
    } catch (error: any) {
      if (
        error?.code === 'P2002' ||
        error?.code === '23P01' ||
        error?.message?.includes('vehicle_calendar') ||
        error?.message?.includes('exclusion')
      ) {
        throw new ConflictException({
          code: 'VEHICLE_UNAVAILABLE',
          message: 'Xe đã có lịch được giữ hoặc chủ xe bận trong khung giờ này',
        });
      }
      if (error?.message?.includes('bookings_renter_not_owner')) {
        throw new ForbiddenException({
          code: 'SELF_BOOKING_FORBIDDEN',
          message: 'Chủ xe không thể tự thuê xe của chính mình',
        });
      }
      throw error;
    }
  }

  async getBookings(
    actorId: string,
    query: QueryBookingsDto,
  ): Promise<{
    data: BookingResponseDto[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
  }> {
    const page = query.page || 1;
    const pageSize = query.pageSize || 10;
    const skip = (page - 1) * pageSize;

    const where: any = {};
    if (query.perspective === BookingPerspective.OWNER) {
      where.ownerId = actorId;
      where.OR = [
        { status: { in: ['APPROVED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'] } },
        {
          payments: {
            some: { status: 'SUCCESS', paymentType: { in: ['DEPOSIT', 'FULL_PAYMENT'] } },
          },
        },
      ];
    } else {
      where.renterId = actorId;
    }

    if (query.status) {
      where.status = query.status;
    }

    const [total, items] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          pricingSnapshot: true,
          vehicle: true,
          renter: { select: { id: true, name: true, phone: true } },
          owner: { select: { id: true, name: true, phone: true } },
        },
      }),
    ]);

    return {
      data: items.map((b) => this.formatBookingResponse(b, actorId)),
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1,
      },
    };
  }

  async getBookingById(bookingId: string, actorId: string): Promise<BookingResponseDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        payments: {
          where: {
            status: 'SUCCESS',
            paymentType: { in: ['DEPOSIT', 'RENTAL_FEE', 'FULL_PAYMENT'] },
          },
          select: { amountVnd: true },
        },
        pricingSnapshot: true,
        vehicle: true,
        renter: { select: { id: true, name: true, phone: true } },
        owner: { select: { id: true, name: true, phone: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy đơn đặt xe',
      });
    }

    if (booking.renterId !== actorId && booking.ownerId !== actorId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền truy cập thông tin đơn đặt xe này',
      });
    }

    if (booking.ownerId === actorId && booking.status === 'REQUESTED') {
      await this.requireBookingPayment(bookingId);
    }

    return this.formatBookingResponse(booking, actorId);
  }

  async approveBooking(bookingId: string, actorId: string): Promise<BookingResponseDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy đơn đặt xe',
      });
    }

    if (booking.ownerId !== actorId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Chỉ chủ xe mới có quyền phê duyệt đơn thuê này',
      });
    }

    if (booking.status !== 'REQUESTED') {
      throw new ConflictException({
        code: 'INVALID_TRANSITION',
        message: `Không thể duyệt đơn đang ở trạng thái ${booking.status}. Chỉ duyệt được khi ở trạng thái REQUESTED.`,
      });
    }

    if (booking.requestExpiresAt && booking.requestExpiresAt <= new Date()) {
      throw new ConflictException({
        code: 'BOOKING_EXPIRED',
        message: 'Đã hết thời gian duyệt yêu cầu.',
      });
    }
    await this.requireBookingPayment(bookingId);

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({
        where: { id: bookingId, version: booking.version, requestExpiresAt: { gt: new Date() } },
        data: {
          status: 'APPROVED',
          version: { increment: 1 },
        },
        include: {
          pricingSnapshot: true,
          vehicle: true,
          renter: { select: { id: true, name: true, phone: true } },
          owner: { select: { id: true, name: true, phone: true } },
        },
      });

      const event = await tx.bookingEvent.create({
        data: {
          bookingId,
          actorId,
          eventType: 'BOOKING_APPROVED',
          fromStatus: 'REQUESTED',
          toStatus: 'APPROVED',
          reason: 'Chủ xe đã phê duyệt yêu cầu đặt xe',
        },
      });

      await tx.notification.create({
        data: {
          userId: booking.renterId,
          bookingId,
          eventId: event.id,
          type: 'BOOKING_APPROVED',
        },
      });

      return this.formatBookingResponse(updated, actorId);
    });
  }

  async rejectBooking(
    bookingId: string,
    actorId: string,
    reason: string,
  ): Promise<BookingResponseDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy đơn đặt xe',
      });
    }

    if (booking.ownerId !== actorId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Chỉ chủ xe mới có quyền từ chối đơn thuê này',
      });
    }

    if (booking.status !== 'REQUESTED') {
      throw new ConflictException({
        code: 'INVALID_TRANSITION',
        message: `Không thể từ chối đơn đang ở trạng thái ${booking.status}. Chỉ từ chối được khi ở trạng thái REQUESTED.`,
      });
    }

    await this.requireBookingPayment(bookingId);

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({
        where: { id: bookingId, version: booking.version },
        data: {
          status: 'REJECTED',
          reason,
          version: { increment: 1 },
        },
        include: {
          pricingSnapshot: true,
          vehicle: true,
          renter: { select: { id: true, name: true, phone: true } },
          owner: { select: { id: true, name: true, phone: true } },
        },
      });

      // Release calendar hold
      await tx.vehicleCalendar.updateMany({
        where: { bookingId, releasedAt: null },
        data: { releasedAt: new Date() },
      });

      // Reverse promotion usage if any
      const usage = await tx.promotionUsage.findFirst({
        where: { bookingId },
      });
      if (usage) {
        await tx.promotion.update({
          where: { id: usage.promotionId },
          data: { usedCount: { decrement: 1 } },
        });
        await tx.promotionUsage.delete({
          where: { id: usage.id },
        });
      }

      const event = await tx.bookingEvent.create({
        data: {
          bookingId,
          actorId,
          eventType: 'BOOKING_REJECTED',
          fromStatus: 'REQUESTED',
          toStatus: 'REJECTED',
          reason,
        },
      });

      await tx.notification.create({
        data: {
          userId: booking.renterId,
          bookingId,
          eventId: event.id,
          type: 'BOOKING_REJECTED',
        },
      });

      await closeBookingResources(tx, bookingId, booking.renterId);
      return this.formatBookingResponse(updated, actorId);
    });
  }

  async cancelBooking(
    bookingId: string,
    actorId: string,
    reason: string,
  ): Promise<BookingResponseDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy đơn đặt xe',
      });
    }

    if (booking.renterId !== actorId && booking.ownerId !== actorId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền hủy đơn đặt xe này',
      });
    }

    if (booking.status !== 'REQUESTED' && booking.status !== 'APPROVED') {
      throw new ConflictException({
        code: 'INVALID_TRANSITION',
        message: `Không thể hủy đơn đang ở trạng thái ${booking.status}. Chỉ có thể hủy đơn khi ở trạng thái REQUESTED hoặc APPROVED.`,
      });
    }

    if (booking.status === 'REQUESTED' && booking.ownerId === actorId) {
      await this.requireBookingPayment(bookingId);
    }

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({
        where: { id: bookingId, version: booking.version },
        data: {
          status: 'CANCELLED',
          reason,
          version: { increment: 1 },
        },
        include: {
          pricingSnapshot: true,
          vehicle: true,
          renter: { select: { id: true, name: true, phone: true } },
          owner: { select: { id: true, name: true, phone: true } },
        },
      });

      // Release calendar hold
      await tx.vehicleCalendar.updateMany({
        where: { bookingId, releasedAt: null },
        data: { releasedAt: new Date() },
      });

      // Reverse promotion usage if any
      const usage = await tx.promotionUsage.findFirst({
        where: { bookingId },
      });
      if (usage) {
        await tx.promotion.update({
          where: { id: usage.promotionId },
          data: { usedCount: { decrement: 1 } },
        });
        await tx.promotionUsage.delete({
          where: { id: usage.id },
        });
      }

      const event = await tx.bookingEvent.create({
        data: {
          bookingId,
          actorId,
          eventType: 'BOOKING_CANCELLED',
          fromStatus: booking.status,
          toStatus: 'CANCELLED',
          reason,
        },
      });

      // Stop late payment callbacks from confirming an abandoned checkout.
      await tx.payment.updateMany({
        where: { bookingId, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
      const paid = await tx.payment.findFirst({
        where: { bookingId, status: 'SUCCESS', paymentType: { in: ['DEPOSIT', 'FULL_PAYMENT'] } },
      });
      if (paid) {
        // An unpaid hold was never sent to the owner.
        const recipientId = actorId === booking.renterId ? booking.ownerId : booking.renterId;
        await tx.notification.create({
          data: {
            userId: recipientId,
            bookingId,
            eventId: event.id,
            type: 'BOOKING_CANCELLED',
          },
        });
      }

      await closeBookingResources(tx, bookingId, booking.renterId);
      return this.formatBookingResponse(updated, actorId);
    });
  }

  async completeBooking(bookingId: string, actorId: string): Promise<BookingResponseDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        inspections: {
          include: { photos: true },
        },
      },
    });

    if (!booking) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy đơn đặt xe',
      });
    }

    if (booking.renterId !== actorId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Chỉ người thuê của chuyến đi mới có quyền thực hiện trả xe và hoàn tất chuyến đi',
      });
    }

    if (booking.status === 'COMPLETED') {
      return this.getBookingById(bookingId, actorId);
    }

    if (booking.status !== 'IN_PROGRESS') {
      throw new ConflictException({
        code: 'INVALID_TRANSITION',
        message: `Chỉ có thể hoàn tất chuyến đi khi đang ở trạng thái IN_PROGRESS (hiện tại là: ${booking.status})`,
      });
    }

    // BR-08 / BR-09: Kiểm tra không có thao tác Keyless nào đang dở dang (PENDING / UNKNOWN)
    const unresolvedOp = await this.prisma.keylessOperation.findFirst({
      where: {
        bookingId,
        status: { in: [KeylessOperationStatus.PENDING, KeylessOperationStatus.UNKNOWN] },
      },
    });

    if (unresolvedOp) {
      throw new ConflictException({
        code: 'UNRESOLVED_OPERATION',
        message: 'Đang có một thao tác điều khiển khóa xe chưa hoàn tất, không thể hoàn tất trả xe',
      });
    }

    // BR-10 / REQ-CAR-05: Kiểm tra biên bản trả xe CHECK_OUT bắt buộc đã được ký chốt
    const checkOutInspection = booking.inspections.find(
      (i) => i.type === InspectionType.CHECK_OUT && i.acknowledged && i.finalizedAt,
    );

    if (!checkOutInspection) {
      throw new UnprocessableEntityException({
        code: 'CHECKLIST_INCOMPLETE',
        message:
          'Cần hoàn thành và ký chốt biên bản kiểm tra trả xe (CHECK_OUT) trước khi hoàn tất chuyến đi',
      });
    }

    // BR-10: Kiểm tra số km ODO lúc trả không nhỏ hơn lúc nhận
    const checkInInspection = booking.inspections.find((i) => i.type === InspectionType.CHECK_IN);

    if (checkInInspection && checkOutInspection.odometerKm < checkInInspection.odometerKm) {
      throw new UnprocessableEntityException({
        code: 'INVALID_ODOMETER',
        message: `Số km lúc trả xe (${checkOutInspection.odometerKm} km) không được nhỏ hơn số km lúc nhận xe (${checkInInspection.odometerKm} km)`,
      });
    }

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({
        where: { id: bookingId, version: booking.version },
        data: {
          status: 'COMPLETED',
          version: { increment: 1 },
        },
        include: {
          pricingSnapshot: true,
          vehicle: true,
          renter: { select: { id: true, name: true, phone: true } },
          owner: { select: { id: true, name: true, phone: true } },
        },
      });

      // Giải phóng lịch xe
      await tx.vehicleCalendar.updateMany({
        where: { bookingId, releasedAt: null },
        data: { releasedAt: new Date() },
      });

      // Ghi nhận sự kiện
      const event = await tx.bookingEvent.create({
        data: {
          bookingId,
          actorId,
          eventType: 'TRIP_COMPLETED',
          fromStatus: 'IN_PROGRESS',
          toStatus: 'COMPLETED',
          reason: 'Khách thuê đã hoàn tất trả xe và chốt biên bản bàn giao thành công',
        },
      });

      // Thông báo cho chủ xe
      await tx.notification.create({
        data: {
          userId: booking.ownerId,
          bookingId,
          eventId: event.id,
          type: 'TRIP_COMPLETED',
        },
      });

      // Thông báo cho khách thuê
      await tx.notification.create({
        data: {
          userId: booking.renterId,
          bookingId,
          eventId: event.id,
          type: 'TRIP_COMPLETED',
        },
      });

      return this.formatBookingResponse(updated, actorId);
    });
  }

  private async requireBookingPayment(bookingId: string): Promise<void> {
    const paid = await this.prisma.payment.findFirst({
      where: { bookingId, status: 'SUCCESS', paymentType: { in: ['DEPOSIT', 'FULL_PAYMENT'] } },
    });
    if (!paid)
      throw new ConflictException({
        code: 'PAYMENT_REQUIRED',
        message: 'Yêu cầu chỉ được gửi tới chủ xe sau khi thanh toán thành công.',
      });
  }

  private formatBookingResponse(booking: any, actorId?: string): BookingResponseDto {
    const isOwner = actorId ? booking.ownerId === actorId : false;
    const isApprovedOrBeyond = ['APPROVED', 'IN_PROGRESS', 'COMPLETED'].includes(booking.status);
    const canSeePrivate = isOwner || isApprovedOrBeyond;

    return {
      ...(booking.payments && {
        isFullyPaid: Boolean(
          booking.pricingSnapshot &&
          booking.pricingSnapshot.totalVnd > 0 &&
          booking.payments.reduce(
            (sum: bigint, p: { amountVnd: bigint }) => sum + BigInt(p.amountVnd),
            0n,
          ) >= BigInt(booking.pricingSnapshot.totalVnd),
        ),
      }),
      id: booking.id,
      vehicleId: booking.vehicleId,
      renterId: booking.renterId,
      ownerId: booking.ownerId,
      startAt: booking.startAt instanceof Date ? booking.startAt.toISOString() : booking.startAt,
      endAt: booking.endAt instanceof Date ? booking.endAt.toISOString() : booking.endAt,
      status: booking.status,
      requestExpiresAt:
        booking.requestExpiresAt instanceof Date
          ? booking.requestExpiresAt.toISOString()
          : booking.requestExpiresAt,
      completedAt: booking.completedAt
        ? booking.completedAt instanceof Date
          ? booking.completedAt.toISOString()
          : booking.completedAt
        : null,
      reason: booking.reason || null,
      version: booking.version,
      createdAt:
        booking.createdAt instanceof Date ? booking.createdAt.toISOString() : booking.createdAt,
      vehicle: booking.vehicle
        ? {
            id: booking.vehicle.id,
            brand: booking.vehicle.brand,
            model: booking.vehicle.model,
            year: booking.vehicle.year,
            city: booking.vehicle.city,
            pricePerDayVnd: Number(booking.vehicle.pricePerDayVnd),
            keylessSupported: booking.vehicle.keylessSupported,
            plateNormalized: canSeePrivate ? booking.vehicle.plateNormalized : null,
            pickupAddress: canSeePrivate ? booking.vehicle.pickupAddress : null,
            coverImageUrl: (() => {
              if (booking.vehicle.photos && booking.vehicle.photos.length > 0) {
                const first = booking.vehicle.photos[0];
                if (first.media && first.media.state === 'VERIFIED') {
                  const key = first.media.finalKey || first.media.stagingKey;
                  return `/api/v1/media/${key}`;
                }
              }
              return `/api/v1/media/vehicles/${booking.vehicle.id}/cover.jpg`;
            })(),
          }
        : undefined,
      pricingSnapshot: booking.pricingSnapshot
        ? {
            currency: booking.pricingSnapshot.currency,
            pricePerDayVnd: Number(booking.pricingSnapshot.pricePerDayVnd),
            rentalDays: booking.pricingSnapshot.rentalDays,
            subtotalVnd: Number(booking.pricingSnapshot.subtotalVnd),
            serviceFeeVnd: Number(booking.pricingSnapshot.serviceFeeVnd),
            depositVnd: Number(booking.pricingSnapshot.depositVnd),
            totalVnd: Number(booking.pricingSnapshot.totalVnd),
            pricingVersion: booking.pricingSnapshot.pricingVersion,
          }
        : null,
      renter: booking.renter
        ? {
            id: booking.renter.id,
            name: booking.renter.name,
            phone: booking.renter.phone,
          }
        : undefined,
      owner: booking.owner
        ? {
            id: booking.owner.id,
            name: booking.owner.name,
            phone: booking.owner.phone,
          }
        : undefined,
    };
  }
}
