import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { SessionGuard } from '../auth/guards/session.guard';
import { OptionalSessionGuard } from '../auth/guards/optional-session.guard';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PublicCsrf } from '../auth/decorators/public-csrf.decorator';
import { BookingStatus } from '@prisma/client';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  @UseGuards(OptionalSessionGuard)
  @PublicCsrf()
  async listBookings(
    @CurrentUser('id') actorId: string,
    @Query('perspective') perspective: 'renter' | 'owner',
    @Query('status') status: BookingStatus,
    @Req() req: any,
  ) {
    const userId = actorId || req?.user?.id || req?.headers?.['x-user-id'];
    return this.bookingsService.listBookings(userId, perspective, status);
  }

  @Post()
  @UseGuards(SessionGuard, CsrfGuard)
  async createBooking(
    @CurrentUser('id') actorId: string,
    @Body() dto: CreateBookingDto,
    @Req() req: any,
  ) {
    const renterId = actorId || req?.user?.id || req?.headers?.['x-user-id'] || 'default-renter-id';
    const idempotencyKey = dto.idempotencyKey || req?.headers?.['idempotency-key'];
    return this.bookingsService.createBooking(renterId, { ...dto, idempotencyKey });
  }

  @Post(':id/approve')
  @UseGuards(SessionGuard, CsrfGuard)
  async approveBooking(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
    @Req() req: any,
  ) {
    const userId = actorId || req?.user?.id || req?.headers?.['x-user-id'] || 'default-owner-id';
    return this.bookingsService.approveBooking(userId, id);
  }

  @Post(':id/reject')
  @UseGuards(SessionGuard, CsrfGuard)
  async rejectBooking(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') actorId: string,
    @Req() req: any,
  ) {
    const userId = actorId || req?.user?.id || req?.headers?.['x-user-id'] || 'default-owner-id';
    return this.bookingsService.rejectBooking(userId, id, reason);
  }

  @Post(':id/cancel')
  @UseGuards(SessionGuard, CsrfGuard)
  async cancelBooking(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') actorId: string,
    @Req() req: any,
  ) {
    const userId = actorId || req?.user?.id || req?.headers?.['x-user-id'] || 'default-renter-id';
    return this.bookingsService.cancelBooking(userId, id, reason);
  }

  @Post(':id/complete')
  @UseGuards(SessionGuard, CsrfGuard)
  async completeBooking(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
    @Req() req: any,
  ) {
    const userId = actorId || req?.user?.id || req?.headers?.['x-user-id'] || 'default-user-id';
    return this.bookingsService.completeBooking(userId, id);
  }

  @Get(':id')
  @UseGuards(OptionalSessionGuard)
  @PublicCsrf()
  async getBooking(@Param('id') id: string, @CurrentUser('id') actorId: string) {
    return this.bookingsService.getBookingById(id, actorId);
  }
}
