import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { KycService } from './kyc.service';
import { SubmitLicenseDto } from './dto/submit-license.dto';
import { VerifyKycDto } from './dto/verify-kyc.dto';
import { OptionalSessionGuard } from '../auth/guards/optional-session.guard';
import { PublicCsrf } from '../auth/decorators/public-csrf.decorator';

@Controller()
@UseGuards(OptionalSessionGuard)
export class KycController {
  constructor(private readonly kycService: KycService) {}

  @Post(['users/me/driver-license', 'kyc/license'])
  @PublicCsrf()
  async submitLicense(@Body() dto: SubmitLicenseDto, @Req() req: any) {
    const userId = req.user?.id || req.headers['x-user-id'];
    if (!userId) {
      throw new UnauthorizedException('Yêu cầu đăng nhập để nộp hồ sơ bằng lái xe');
    }
    return this.kycService.submitLicense(userId, dto);
  }

  @Get(['users/me/driver-license', 'kyc/me'])
  async getMyKyc(@Req() req: any) {
    const userId = req.user?.id || req.headers['x-user-id'];
    if (!userId) {
      return null;
    }
    return this.kycService.getMyKyc(userId);
  }

  @Get(['users/admin/driver-licenses', 'kyc/admin/licenses'])
  async adminListLicenses(@Req() req: any) {
    const adminEmail =
      req.user?.email || req.headers['x-admin-email'] || 'admin@carsharing.local';
    return this.kycService.adminListLicenses(adminEmail);
  }

  @Post(['users/:id/driver-license/verify', 'kyc/admin/licenses/:id/verify'])
  @PublicCsrf()
  async adminVerifyLicense(@Param('id') id: string, @Body() dto: VerifyKycDto, @Req() req: any) {
    const adminEmail =
      req.user?.email || req.headers['x-admin-email'] || 'admin@carsharing.local';
    return this.kycService.adminVerifyLicense(adminEmail, id, dto);
  }
}
