import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { SessionGuard } from '../auth/guards/session.guard';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PublicCsrf } from '../auth/decorators/public-csrf.decorator';

@Controller('bookings')
@UseGuards(SessionGuard, CsrfGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  async createBooking(
    @CurrentUser('id') actorId: string,
    @Body() dto: CreateBookingDto,
    @Req() req: any,
  ) {
    const renterId = actorId || req?.headers?.['x-user-id'] || 'default-renter-id';
    return this.bookingsService.createBooking(renterId, dto);
  }

  @Post(':id/approve')
  async approveBooking(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
    @Req() req: any,
  ) {
    const userId = actorId || req?.headers?.['x-user-id'] || 'default-owner-id';
    return this.bookingsService.approveBooking(userId, id);
  }

  @Post(':id/reject')
  async rejectBooking(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') actorId: string,
    @Req() req: any,
  ) {
    const userId = actorId || req?.headers?.['x-user-id'] || 'default-owner-id';
    return this.bookingsService.rejectBooking(userId, id, reason);
  }

  @Get(':id')
  @PublicCsrf()
  async getBooking(@Param('id') id: string) {
    return this.bookingsService.getBookingById(id);
  }
}
