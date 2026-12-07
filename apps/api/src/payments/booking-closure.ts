import { Prisma } from '@prisma/client';

// Caller holds the booking row lock inside its transaction.
export async function closeBookingResources(
  tx: Prisma.TransactionClient,
  bookingId: string,
  renterId: string,
): Promise<void> {
  await tx.vehicleCalendar.updateMany({
    where: { bookingId, releasedAt: null },
    data: { releasedAt: new Date() },
  });
  await tx.payment.updateMany({
    where: { bookingId, status: 'PENDING' },
    data: { status: 'CANCELLED' },
  });
  const payments = await tx.payment.findMany({ where: { bookingId, status: 'SUCCESS' } });
  const collected = payments
    .filter((p) => p.paymentType !== 'REFUND')
    .reduce((s, p) => s + p.amountVnd, 0n);
  const refunded = payments
    .filter((p) => p.paymentType === 'REFUND')
    .reduce((s, p) => s + p.amountVnd, 0n);
  if (collected > refunded)
    await tx.payment.create({
      data: {
        bookingId,
        renterId,
        amountVnd: collected - refunded,
        paymentType: 'REFUND',
        status: 'SUCCESS',
        provider: 'SANDBOX_GATEWAY',
        transactionRef: 'CLOSE-REFUND-' + bookingId,
        paidAt: new Date(),
      },
    });
  const usage = await tx.promotionUsage.findFirst({ where: { bookingId } });
  if (usage) {
    await tx.promotion.update({
      where: { id: usage.promotionId },
      data: { usedCount: { decrement: 1 } },
    });
    await tx.promotionUsage.delete({ where: { id: usage.id } });
  }
}
