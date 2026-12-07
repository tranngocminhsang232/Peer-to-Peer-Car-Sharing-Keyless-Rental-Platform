import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PromotionsService } from '../promotions/promotions.service';
import { CalculatePricingDto, InsurancePackageTier } from './dto/calculate-pricing.dto';
import { QuoteDto } from './dto/quote.dto';

const PRICING_VERSION = 'daily-v1';
const MIN_RENTAL_HOURS = 1;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const PLATFORM_SERVICE_FEE_RATE = 0.1;
const WEEKEND_SURCHARGE_RATE = 0.1;
const INSURANCE_STANDARD_RATE_PER_DAY = 100_000;
const INSURANCE_PREMIUM_RATE_PER_DAY = 200_000;
const DEPOSIT_STANDARD_VND = 5_000_000;
const DEPOSIT_MID_VND = 10_000_000;
const DEPOSIT_HIGH_VND = 15_000_000;
const MID_PRICE_THRESHOLD_VND = 1_000_000;
const HIGH_PRICE_THRESHOLD_VND = 2_000_000;

@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly promotionsService: PromotionsService,
  ) {}

  async calculateQuote(dto: CalculatePricingDto): Promise<QuoteDto> {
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

    // 1. Fetch Vehicle
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: dto.vehicleId },
    });

    if (!vehicle || vehicle.status !== 'PUBLISHED') {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy xe hoặc xe chưa được công khai trên hệ thống',
      });
    }

    // 2. Calculate Rental Days (round up to 24h blocks)
    const rentalDays = Math.max(1, Math.ceil(durationMs / DAY_MS));
    const pricePerDayVnd = Number(vehicle.pricePerDayVnd);
    const baseRentVnd = pricePerDayVnd * rentalDays;

    // 3. Peak/Weekend Surcharge (Saturday and Sunday)
    let weekendDays = 0;
    const current = new Date(start);
    while (current < end) {
      const day = current.getUTCDay();
      if (day === 0 || day === 6) {
        weekendDays++;
      }
      current.setUTCDate(current.getUTCDate() + 1);
    }
    const peakSurchargeVnd = Math.round(weekendDays * (pricePerDayVnd * WEEKEND_SURCHARGE_RATE));

    // 4. Insurance Fee
    let insuranceDaily = 0;
    if (dto.insurancePackage === InsurancePackageTier.PREMIUM) {
      insuranceDaily = INSURANCE_PREMIUM_RATE_PER_DAY;
    } else if (dto.insurancePackage === InsurancePackageTier.STANDARD) {
      insuranceDaily = INSURANCE_STANDARD_RATE_PER_DAY;
    }
    const insuranceFeeVnd = insuranceDaily * rentalDays;

    // 5. Discount Calculation (G2-03 Promotion Engine)
    let discountVnd = 0;
    const subtotalBeforeDiscountVnd = baseRentVnd + peakSurchargeVnd + insuranceFeeVnd;
    if (dto.voucherCode && dto.voucherCode.trim().length > 0) {
      const promotionResult = await this.promotionsService.validatePromotion(
        dto.voucherCode,
        subtotalBeforeDiscountVnd,
      );
      discountVnd = promotionResult.discountVnd;
    }

    // 6. Subtotal
    const subtotalVnd = Math.max(0, subtotalBeforeDiscountVnd - discountVnd);

    // 7. Platform Service Fee (10% of baseRent + peakSurcharge)
    const serviceFeeVnd = Math.round((baseRentVnd + peakSurchargeVnd) * PLATFORM_SERVICE_FEE_RATE);

    // 8. Deposit based on daily price tier
    let depositVnd = DEPOSIT_STANDARD_VND;
    if (pricePerDayVnd > HIGH_PRICE_THRESHOLD_VND) {
      depositVnd = DEPOSIT_HIGH_VND;
    } else if (pricePerDayVnd > MID_PRICE_THRESHOLD_VND) {
      depositVnd = DEPOSIT_MID_VND;
    }

    // 9. Total (Strict mathematical integrity: total = subtotal + serviceFee + deposit)
    const totalVnd = subtotalVnd + serviceFeeVnd + depositVnd;

    // 10. Check Calendar Availability
    const now = new Date();
    const conflict = await this.prisma.vehicleCalendar.findFirst({
      include: { booking: { select: { status: true } } },
      where: {
        vehicleId: vehicle.id,
        releasedAt: null,
        startAt: { lt: end },
        endAt: { gt: start },
        OR: [
          { kind: 'OWNER_BLOCK' },
          { booking: { status: { not: 'REQUESTED' } } },
          { booking: { status: 'REQUESTED', requestExpiresAt: { gt: now } } },
        ],
      },
    });

    const available = !conflict;
    const unavailableReason = conflict
      ? conflict.kind === 'OWNER_BLOCK'
        ? 'Chủ xe đã chặn lịch cho thuê trong khoảng thời gian này.'
        : conflict.booking?.status === 'IN_PROGRESS'
          ? 'Xe đang có chuyến thuê trùng với khoảng thời gian đã chọn.'
          : 'Xe đã có lịch đặt trong khoảng thời gian này.'
      : undefined;

    return {
      vehicleId: vehicle.id,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      pricePerDayVnd,
      rentalDays,
      subtotalVnd,
      serviceFeeVnd,
      depositVnd,
      totalVnd,
      pricingVersion: PRICING_VERSION,
      available,
      unavailableReason,
      breakdown: {
        rentalDays,
        pricePerDayVnd,
        baseRentVnd,
        peakSurchargeVnd,
        insuranceFeeVnd,
        discountVnd,
        subtotalVnd,
        serviceFeeVnd,
        depositVnd,
        totalVnd,
      },
    };
  }
}
