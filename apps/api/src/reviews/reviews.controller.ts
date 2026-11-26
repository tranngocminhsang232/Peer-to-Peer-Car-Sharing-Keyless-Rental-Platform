import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  async createReview(@Body() dto: CreateReviewDto, @Req() req: any) {
    const authorId = req.user?.id || req.headers['x-user-id'] || 'default-author-id';
    return this.reviewsService.createReview(authorId, dto);
  }

  @Get('vehicle/:vehicleId')
  async getVehicleReviews(@Param('vehicleId') vehicleId: string) {
    return this.reviewsService.getVehicleReviews(vehicleId);
  }

  @Get('user/:userId')
  async getUserReviews(@Param('userId') userId: string) {
    return this.reviewsService.getUserReviews(userId);
  }
}
