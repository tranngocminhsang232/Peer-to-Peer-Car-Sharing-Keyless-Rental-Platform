import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  async createBooking(@Body() dto: CreateBookingDto, @Req() req: any) {
    const renterId = req.user?.id || req.headers['x-user-id'] || 'default-renter-id';
    return this.bookingsService.createBooking(renterId, dto);
  }

  @Post(':id/approve')
  async approveBooking(@Param('id') id: string, @Req() req: any) {
    const actorId = req.user?.id || req.headers['x-user-id'] || 'default-owner-id';
    return this.bookingsService.approveBooking(actorId, id);
  }

  @Post(':id/reject')
  async rejectBooking(@Param('id') id: string, @Body('reason') reason: string, @Req() req: any) {
    const actorId = req.user?.id || req.headers['x-user-id'] || 'default-owner-id';
    return this.bookingsService.rejectBooking(actorId, id, reason);
  }

  @Get(':id')
  async getBooking(@Param('id') id: string) {
    return this.bookingsService.getBookingById(id);
  }
}
