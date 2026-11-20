export interface ReviewResponseDto {
  id: string;
  bookingId: string;
  authorId: string;
  targetUserId: string;
  score: number;
  comment: string;
  createdAt: string;
  authorName?: string;
}

export interface VehicleReviewsSummaryDto {
  vehicleId: string;
  averageScore: number;
  totalReviews: number;
  reviews: ReviewResponseDto[];
}
