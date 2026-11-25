import { IsNotEmpty, IsString } from 'class-validator';

export class SubmitLicenseDto {
  @IsNotEmpty()
  @IsString()
  licenseNumber!: string;

  @IsNotEmpty()
  @IsString()
  fullName!: string;

  @IsNotEmpty()
  @IsString()
  dateOfBirth!: string;

  @IsNotEmpty()
  @IsString()
  licenseClass!: string;

  @IsNotEmpty()
  @IsString()
  expiryDate!: string;

  @IsNotEmpty()
  @IsString()
  frontImageId!: string;

  @IsNotEmpty()
  @IsString()
  backImageId!: string;
}
