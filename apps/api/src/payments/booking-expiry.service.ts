import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { closeBookingResources } from './booking-closure';

@Injectable()
export class BookingExpiryService implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly prisma: PrismaService) {}
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.sweep();
    }, 30000);
    this.timer.unref();
    void this.sweep();
  }
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
  async sweep(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const bookings = await this.prisma.booking.findMany({
        where: { status: 'REQUESTED', requestExpiresAt: { lte: new Date() } },
        take: 100,
      });
      for (const booking of bookings)
        await this.prisma.$transaction(async (tx) => {
          const claim = await tx.booking.updateMany({
            where: {
              id: booking.id,
              status: 'REQUESTED',
              version: booking.version,
              requestExpiresAt: { lte: new Date() },
            },
            data: {
              status: 'EXPIRED',
              version: { increment: 1 },
              reason: 'Hết thời gian thanh toán hoặc chờ chủ xe duyệt.',
            },
          });
          if (claim.count !== 1) return;
          await closeBookingResources(tx, booking.id, booking.renterId);
          const event = await tx.bookingEvent.create({
            data: {
              bookingId: booking.id,
              actorId: booking.renterId,
              eventType: 'BOOKING_EXPIRED',
              fromStatus: 'REQUESTED',
              toStatus: 'EXPIRED',
            },
          });
          await tx.notification.create({
            data: {
              bookingId: booking.id,
              userId: booking.renterId,
              eventId: event.id,
              type: 'BOOKING_EXPIRED',
            },
          });
        });
    } catch (error) {
      Logger.error(error instanceof Error ? error.message : 'Expiry sweep failed', 'BookingExpiry');
    } finally {
      this.running = false;
    }
  }
}
