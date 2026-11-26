import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateBookingDto {
  @IsNotEmpty()
  @IsString()
  vehicleId!: string;

  @IsNotEmpty()
  @IsString()
  startAt!: string;

  @IsNotEmpty()
  @IsString()
  endAt!: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
