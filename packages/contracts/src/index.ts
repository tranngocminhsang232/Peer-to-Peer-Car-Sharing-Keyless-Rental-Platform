export * from './schema';
import type { components, operations } from './schema';

export type VehicleSummary = components['schemas']['VehicleSummaryDto'];
export type VehicleDetail = components['schemas']['VehicleDetailDto'];
export type PaginationMeta = components['schemas']['PaginationMetaDto'];
export type VehicleOptions = components['schemas']['VehicleOptionsDto'];
export type AmenityOption = components['schemas']['AmenityOptionDto'];

export type User = components['schemas']['UserDto'];
export type AuthResponse = components['schemas']['AuthResponseDto'];
export type CsrfResponse = components['schemas']['CsrfResponseDto'];

export type DriverLicense = components['schemas']['DriverLicenseDto'];
export type SubmitDriverLicensePayload = components['schemas']['SubmitDriverLicenseDto'];
export type VerifyDriverLicensePayload = components['schemas']['VerifyDriverLicenseDto'];

export type CreateUploadIntentPayload = components['schemas']['CreateUploadIntentDto'];
export type UploadIntentResponse = components['schemas']['UploadIntentResponseDto'];
export type MediaReadUrlResponse = components['schemas']['MediaReadUrlResponseDto'];
export type MediaObject = components['schemas']['MediaObjectDto'];

export type CreateVehiclePayload = components['schemas']['CreateVehicleDto'];
export type UpdateVehiclePayload = components['schemas']['UpdateVehicleDto'];
export type OwnerVehicle = components['schemas']['OwnerVehicleDto'];

export type GetVehiclesQuery = operations['VehiclesController_getVehicles']['parameters']['query'];
export type GetVehiclesResponse = {
  data: VehicleSummary[];
  meta: PaginationMeta;
};
export type GetVehicleOptionsResponse = {
  data: VehicleOptions;
};
export type GetVehicleDetailResponse = {
  data: VehicleDetail;
};
export type LoginResponse = {
  data: AuthResponse;
};
export type RegisterResponse = {
  data: AuthResponse;
};
export type CsrfResponseWrapper = {
  data: CsrfResponse;
};
export type UserProfileResponse = {
  data: User;
};
export type DriverLicenseResponse = {
  data: DriverLicense | null;
};
export type OwnerVehiclesResponse = {
  data: OwnerVehicle[];
};
export type OwnerVehicleResponse = {
  data: OwnerVehicle;
};
export type UploadIntentResponseWrapper = {
  data: UploadIntentResponse;
};
export type MediaReadUrlResponseWrapper = {
  data: MediaReadUrlResponse;
};
export type MediaObjectResponseWrapper = {
  data: MediaObject;
};

export type Quote = components['schemas']['QuoteDto'];
export type PricingBreakdown = components['schemas']['PricingBreakdownDto'];
export type CalculatePricingPayload = components['schemas']['CalculatePricingDto'];
export type QuoteResponse = {
  data: Quote;
};

export type ValidatedPromotion = components['schemas']['ValidatedPromotionDto'];
export type ValidatePromotionPayload = components['schemas']['ValidatePromotionDto'];
export type ValidatePromotionResponse = {
  data: ValidatedPromotion;
};

export type Booking = components['schemas']['BookingResponseDto'];
export type CreateBookingPayload = components['schemas']['CreateBookingDto'];
export type RejectBookingPayload = components['schemas']['RejectBookingDto'];
export type CancelBookingPayload = components['schemas']['CancelBookingDto'];
export type BookingResponse = {
  data: Booking;
};
export type BookingsListResponse = {
  data: Booking[];
  meta: PaginationMeta;
};

export type Payment = components['schemas']['PaymentResponseDto'];
export type CreatePaymentIntentPayload = components['schemas']['CreatePaymentIntentDto'];
export type PaymentWebhookPayload = components['schemas']['PaymentWebhookDto'];
export type SimulatePaymentPayload = components['schemas']['SimulatePaymentDto'];
export type PaymentResponse = {
  data: Payment;
};

export type Inspection = components['schemas']['InspectionResponseDto'];
export type InspectionPhoto = components['schemas']['InspectionPhotoDto'];
export type SaveInspectionPayload = components['schemas']['SaveInspectionDto'];
export type InspectionResponse = {
  data: Inspection;
};
export type InspectionsListResponse = {
  data: Inspection[];
};

export type TriggerKeylessPayload = components['schemas']['TriggerKeylessDto'];
export type KeylessOperation = components['schemas']['KeylessOperationResponseDto'];
export type KeylessOperationResponse = {
  data: KeylessOperation;
};

export type DepositSettlement = components['schemas']['DepositSettlementResponseDto'];
export type SettleDepositPayload = components['schemas']['SettleDepositDto'];
export type DepositSettlementResponse = {
  data: DepositSettlement;
};

export type Review = components['schemas']['ReviewResponseDto'];
export type CreateReviewPayload = components['schemas']['CreateReviewDto'];
export type VehicleReviewsSummary = components['schemas']['VehicleReviewsSummaryDto'];
export type ReviewResponse = {
  data: Review;
};
export type ReviewsListResponse = {
  data: Review[];
};
export type VehicleReviewsResponse = {
  data: VehicleReviewsSummary;
};

export interface HealthCheckData {
  status: 'UP' | 'DOWN';
  timestamp: string;
  services: {
    database: 'UP' | 'DOWN';
  };
}

export type HealthCheckResponse = {
  data: HealthCheckData;
};
