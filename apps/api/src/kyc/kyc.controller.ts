import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { KycService } from './kyc.service';
import { SubmitLicenseDto } from './dto/submit-license.dto';
import { VerifyKycDto } from './dto/verify-kyc.dto';

@Controller('kyc')
export class KycController {
  constructor(private readonly kycService: KycService) {}

  @Post('license')
  async submitLicense(@Body() dto: SubmitLicenseDto, @Req() req: any) {
    const userId = req.user?.id || req.headers['x-user-id'] || 'default-user-id';
    return this.kycService.submitLicense(userId, dto);
  }

  @Get('me')
  async getMyKyc(@Req() req: any) {
    const userId = req.user?.id || req.headers['x-user-id'] || 'default-user-id';
    return this.kycService.getMyKyc(userId);
  }

  @Get('admin/licenses')
  async adminListLicenses(@Req() req: any) {
    const adminEmail = req.user?.email || req.headers['x-admin-email'] || 'admin@carsharing.com';
    return this.kycService.adminListLicenses(adminEmail);
  }

  @Post('admin/licenses/:id/verify')
  async adminVerifyLicense(@Param('id') id: string, @Body() dto: VerifyKycDto, @Req() req: any) {
    const adminEmail = req.user?.email || req.headers['x-admin-email'] || 'admin@carsharing.com';
    return this.kycService.adminVerifyLicense(adminEmail, id, dto);
  }
}
