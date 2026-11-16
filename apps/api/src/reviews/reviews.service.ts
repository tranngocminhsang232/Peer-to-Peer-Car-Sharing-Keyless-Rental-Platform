import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewResponseDto, VehicleReviewsSummaryDto } from './dto/review-response.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tạo đánh giá hai chiều sau khi chuyến đi hoàn tất (COMPLETED)
   */
  async createReview(authorId: string, dto: CreateReviewDto): Promise<ReviewResponseDto> {
    const { bookingId, score, comment } = dto;

    // 1. Kiểm tra booking tồn tại kèm thông tin xe
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking không tồn tại');
    }

    // 2. Scenario Đánh giá sớm: Chỉ được đánh giá khi booking đã COMPLETED
    if (booking.status !== 'COMPLETED') {
      throw new BadRequestException(
        'Chuyến thuê chưa hoàn tất. Chỉ được gửi đánh giá sau khi hoàn tất chuyến!',
      );
    }

    // 3. Scenario Đánh giá hợp lệ: User phải là người thuê hoặc chủ xe
    const isRenter = booking.renterId === authorId;
    const isOwner = booking.vehicle.ownerId === authorId;

    if (!isRenter && !isOwner) {
      throw new ForbiddenException('Bạn không phải là người tham gia chuyến thuê này!');
    }

    // Xác định đối tượng được đánh giá (targetUserId)
    const targetUserId = isRenter ? booking.vehicle.ownerId : booking.renterId;

    // 4. Scenario Đánh giá trùng: Kiểm tra đã review booking này chưa
    const existingReview = await this.prisma.review.findUnique({
      where: {
        bookingId_authorId: {
          bookingId,
          authorId,
        },
      },
    });

    if (existingReview) {
      throw new ConflictException('Bạn đã gửi đánh giá cho chuyến thuê này rồi!');
    }

    // 5. Lưu Review vào database
    const review = await this.prisma.review.create({
      data: {
        bookingId,
        authorId,
        targetUserId,
        score,
        comment,
      },
      include: {
        author: {
          select: { name: true },
        },
      },
    });

    return {
      id: review.id,
      bookingId: review.bookingId,
      authorId: review.authorId,
      targetUserId: review.targetUserId,
      score: review.score,
      comment: review.comment,
      createdAt: review.createdAt.toISOString(),
      authorName: review.author?.name,
    };
  }

  /**
   * Lấy danh sách đánh giá của một xe kèm thống kê tổng quan
   */
  async getVehicleReviews(vehicleId: string): Promise<VehicleReviewsSummaryDto> {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { id: true },
    });

    if (!vehicle) {
      throw new NotFoundException('Xe không tồn tại');
    }

    const reviews = await this.prisma.review.findMany({
      where: {
        booking: { vehicleId },
      },
      include: {
        author: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const totalReviews = reviews.length;
    const totalScore = reviews.reduce((sum, r) => sum + r.score, 0);
    const averageScore = totalReviews > 0 ? Number((totalScore / totalReviews).toFixed(1)) : 0;

    return {
      vehicleId,
      averageScore,
      totalReviews,
      reviews: reviews.map((r) => ({
        id: r.id,
        bookingId: r.bookingId,
        authorId: r.authorId,
        targetUserId: r.targetUserId,
        score: r.score,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
        authorName: r.author?.name,
      })),
    };
  }

  /**
   * Lấy danh sách đánh giá mà user nhận được
   */
  async getUserReviews(userId: string): Promise<ReviewResponseDto[]> {
    const reviews = await this.prisma.review.findMany({
      where: { targetUserId: userId },
      include: {
        author: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reviews.map((r) => ({
      id: r.id,
      bookingId: r.bookingId,
      authorId: r.authorId,
      targetUserId: r.targetUserId,
      score: r.score,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      authorName: r.author?.name,
    }));
  }
}
