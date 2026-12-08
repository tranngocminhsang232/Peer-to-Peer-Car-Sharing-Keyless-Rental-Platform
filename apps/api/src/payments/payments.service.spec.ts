import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PaymentsService, computePaymentSignature } from './payments.service';
import { InspectionType, PaymentStatus, PaymentType } from '@prisma/client';

describe('PaymentsService (unit) - G3-02 Payment Gateway & Escrow', () => {
  let service: PaymentsService;
  let mockPrisma: any;

  const ACTOR_RENTER = '00000000-0000-0000-0000-000000000003';
  const ACTOR_OWNER = '00000000-0000-0000-0000-000000000001';
  const THIRD_PARTY = '00000000-0000-0000-0000-000000000009';
  const BOOKING_ID = '20000000-0000-0000-0000-000000000001';

  const mockBooking = {
    id: BOOKING_ID,
    renterId: ACTOR_RENTER,
    ownerId: ACTOR_OWNER,
    status: 'REQUESTED',
    version: 1,
    pricingSnapshot: {
      depositVnd: BigInt(10000000),
      subtotalVnd: BigInt(4200000),
      serviceFeeVnd: BigInt(420000),
      totalVnd: BigInt(14620000),
    },
    vehicle: {
      id: '10000000-0000-0000-0000-000000000001',
      brand: 'VinFast',
      model: 'VF8 Plus',
    },
  };

  const mockPayment = {
    id: '50000000-0000-0000-0000-000000000001',
    bookingId: BOOKING_ID,
    renterId: ACTOR_RENTER,
    amountVnd: BigInt(10000000),
    paymentType: PaymentType.DEPOSIT,
    status: PaymentStatus.PENDING,
    provider: 'SANDBOX_GATEWAY',
    transactionRef: 'TX-TEST-0001',
    paymentUrl: '/checkout/payment-gateway?ref=TX-TEST-0001',
    gatewayTxnId: null,
    signature: 'sig-test',
    paidAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    booking: mockBooking,
  };

  beforeEach(() => {
    mockPrisma = {
      booking: {
        updateMany: async () => ({ count: 1 }),
        findUnique: async ({ where }: any) => {
          if (where.id === BOOKING_ID) return mockBooking;
          return null;
        },
        update: async (args: any) => ({
          ...mockBooking,
          status: args.data.status,
          reason: args.data.reason,
        }),
      },
      vehicleCalendar: {
        updateMany: async () => ({ count: 1 }),
      },
      payment: {
        findFirst: async () => null,
        findUniqueOrThrow: async () => mockPayment,
        updateMany: async () => ({ count: 1 }),
        create: async (args: any) => ({
          id: '50000000-0000-0000-0000-000000000099',
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        findUnique: async ({ where }: any) => {
          if (where.transactionRef === 'TX-TEST-0001') return mockPayment;
          return null;
        },
        update: async (args: any) => ({
          ...mockPayment,
          status: args.data.status,
          gatewayTxnId: args.data.gatewayTxnId,
          paidAt: args.data.paidAt,
        }),
      },
      bookingEvent: {
        create: async (args: any) => ({ id: 'event-uuid-1', ...args.data }),
      },
      notification: {
        findFirst: async () => null,
        create: async (args: any) => ({ id: 'notif-uuid-1', ...args.data }),
      },
      $transaction: async (cb: any) => cb(mockPrisma),
      promotionUsage: { findFirst: async () => null },
    };

    service = new PaymentsService(mockPrisma);
  });

  describe('computePaymentSignature', () => {
    it('produces deterministic 128-char HMAC-SHA512 hex signature', () => {
      const sig1 = computePaymentSignature('TX-12345', 10000000, 'SUCCESS', 'secret');
      const sig2 = computePaymentSignature('TX-12345', 10000000, 'SUCCESS', 'secret');
      assert.equal(sig1, sig2);
      assert.equal(sig1.length, 128);

      // Different status produces different signature
      const sig3 = computePaymentSignature('TX-12345', 10000000, 'FAILED', 'secret');
      assert.notEqual(sig1, sig3);
    });
  });

  describe('createPaymentIntent', () => {
    it('blocks a second intent after full payment', async () => {
      mockPrisma.booking.findUnique = async () => ({
        ...mockBooking,
        payments: [{ amountVnd: mockBooking.pricingSnapshot.totalVnd }],
      });
      mockPrisma.payment.create = async () => assert.fail('Must not create another payment');
      await assert.rejects(
        () =>
          service.createPaymentIntent(ACTOR_RENTER, {
            bookingId: BOOKING_ID,
            paymentType: PaymentType.FULL_PAYMENT,
          }),
        (error: any) => error.getResponse().code === 'ALREADY_PAID',
      );
    });
    it('rejects 404 if booking not found', async () => {
      await assert.rejects(
        () =>
          service.createPaymentIntent(ACTOR_RENTER, {
            bookingId: 'missing-booking-id',
            paymentType: PaymentType.DEPOSIT,
          }),
        (err: any) => {
          assert.ok(err instanceof NotFoundException);
          assert.equal((err.getResponse() as any).code, 'NOT_FOUND');
          return true;
        },
      );
    });

    it('rejects 403 if requester is not the renter', async () => {
      await assert.rejects(
        () =>
          service.createPaymentIntent(THIRD_PARTY, {
            bookingId: BOOKING_ID,
            paymentType: PaymentType.DEPOSIT,
          }),
        (err: any) => {
          assert.ok(err instanceof ForbiddenException);
          assert.equal((err.getResponse() as any).code, 'FORBIDDEN');
          return true;
        },
      );
    });

    it('rejects 409 if booking is in CANCELLED status', async () => {
      mockPrisma.booking.findUnique = async () => ({
        ...mockBooking,
        status: 'CANCELLED',
      });

      await assert.rejects(
        () =>
          service.createPaymentIntent(ACTOR_RENTER, {
            bookingId: BOOKING_ID,
            paymentType: PaymentType.DEPOSIT,
          }),
        (err: any) => {
          assert.ok(err instanceof ConflictException);
          assert.equal((err.getResponse() as any).code, 'INVALID_BOOKING_STATUS');
          return true;
        },
      );
    });

    it('creates deposit payment intent with correct amount and PENDING status', async () => {
      const res = await service.createPaymentIntent(ACTOR_RENTER, {
        bookingId: BOOKING_ID,
        paymentType: PaymentType.DEPOSIT,
      });

      assert.equal(res.bookingId, BOOKING_ID);
      assert.equal(res.renterId, ACTOR_RENTER);
      assert.equal(res.amountVnd, 10000000);
      assert.equal(res.paymentType, PaymentType.DEPOSIT);
      assert.equal(res.status, PaymentStatus.PENDING);
      assert.ok(res.transactionRef.startsWith('TX-'));
      assert.ok(res.paymentUrl?.includes(res.transactionRef));
    });

    it('creates full payment intent with total amount', async () => {
      const res = await service.createPaymentIntent(ACTOR_RENTER, {
        bookingId: BOOKING_ID,
        paymentType: PaymentType.FULL_PAYMENT,
      });

      assert.equal(res.amountVnd, 14620000);
      assert.equal(res.paymentType, PaymentType.FULL_PAYMENT);
    });
  });

  describe('processWebhook', () => {
    it('does not cancel a paid booking when another attempt fails', async () => {
      mockPrisma.payment.findFirst = async () => ({ id: 'already-paid' });
      mockPrisma.booking.update = async () => assert.fail('Must keep confirmed booking');
      mockPrisma.vehicleCalendar.updateMany = async () => assert.fail('Must retain paid calendar');
      const result = await service.simulatePayment(
        {
          transactionRef: mockPayment.transactionRef,
          status: PaymentStatus.FAILED,
        },
        ACTOR_RENTER,
      );
      assert.equal(result.status, PaymentStatus.FAILED);
    });
    it('notifies the owner only after successful payment', async () => {
      const recipients: any[] = [];
      mockPrisma.notification.create = async ({ data }: any) => {
        recipients.push(data);
        return data;
      };
      await service.simulatePayment(
        {
          transactionRef: mockPayment.transactionRef,
          status: PaymentStatus.SUCCESS,
        },
        ACTOR_RENTER,
      );
      assert.equal(
        recipients.filter((x) => x.userId === ACTOR_OWNER && x.type === 'BOOKING_REQUESTED').length,
        1,
      );
    });

    it('never notifies the owner when payment fails', async () => {
      mockPrisma.notification.create = async () => assert.fail('No owner request on failure');
      await service.simulatePayment(
        {
          transactionRef: mockPayment.transactionRef,
          status: PaymentStatus.FAILED,
        },
        ACTOR_RENTER,
      );
    });

    it('rejects a callback that races with cancellation', async () => {
      mockPrisma.booking.updateMany = async () => ({ count: 0 });
      mockPrisma.payment.update = async () => assert.fail('Must not confirm cancelled booking');
      await assert.rejects(
        () =>
          service.simulatePayment(
            {
              transactionRef: mockPayment.transactionRef,
              status: PaymentStatus.SUCCESS,
            },
            ACTOR_RENTER,
          ),
        (error: any) => error.getResponse().code === 'PAYMENT_STATE_CHANGED',
      );
    });

    it('does not revive a cancelled payment on a late success callback', async () => {
      mockPrisma.payment.findUnique = async () => ({
        ...mockPayment,
        status: PaymentStatus.CANCELLED,
      });
      mockPrisma.$transaction = async () => assert.fail('Must not reopen cancelled payment');
      const result = await service.simulatePayment(
        {
          transactionRef: mockPayment.transactionRef,
          status: PaymentStatus.SUCCESS,
        },
        ACTOR_RENTER,
      );
      assert.equal(result.status, PaymentStatus.CANCELLED);
    });
    it('rejects 403 INVALID_SIGNATURE when HMAC signature is forged', async () => {
      await assert.rejects(
        () =>
          service.processWebhook({
            transactionRef: 'TX-TEST-0001',
            amountVnd: 10000000,
            status: PaymentStatus.SUCCESS,
            signature: 'forged-fake-signature-123456789',
          }),
        (err: any) => {
          assert.ok(err instanceof ForbiddenException);
          assert.equal((err.getResponse() as any).code, 'INVALID_SIGNATURE');
          return true;
        },
      );
    });

    it('rejects 404 if transactionRef does not exist', async () => {
      const validSig = computePaymentSignature('TX-NON-EXISTENT', 10000000, PaymentStatus.SUCCESS);

      await assert.rejects(
        () =>
          service.processWebhook({
            transactionRef: 'TX-NON-EXISTENT',
            amountVnd: 10000000,
            status: PaymentStatus.SUCCESS,
            signature: validSig,
          }),
        (err: any) => {
          assert.ok(err instanceof NotFoundException);
          assert.equal((err.getResponse() as any).code, 'NOT_FOUND');
          return true;
        },
      );
    });

    it('processes SUCCESS webhook, records gatewayTxnId and emits PAYMENT_RECEIVED event', async () => {
      const validSig = computePaymentSignature('TX-TEST-0001', 10000000, PaymentStatus.SUCCESS);

      let eventEmitted = false;
      mockPrisma.bookingEvent.create = async (args: any) => {
        if (args.data.eventType === 'PAYMENT_RECEIVED') eventEmitted = true;
        return { id: 'evt-1' };
      };

      const res = await service.processWebhook({
        transactionRef: 'TX-TEST-0001',
        amountVnd: 10000000,
        status: PaymentStatus.SUCCESS,
        gatewayTxnId: 'VNP-999888',
        signature: validSig,
      });

      assert.equal(res.status, PaymentStatus.SUCCESS);
      assert.equal(res.gatewayTxnId, 'VNP-999888');
      assert.equal(eventEmitted, true);
    });

    it('returns existing payment without re-processing if already resolved (idempotent)', async () => {
      mockPrisma.payment.findUnique = async () => ({
        ...mockPayment,
        status: PaymentStatus.SUCCESS,
        gatewayTxnId: 'VNP-ALREADY-PAID',
        paidAt: new Date(),
      });

      const validSig = computePaymentSignature('TX-TEST-0001', 10000000, PaymentStatus.SUCCESS);

      let transactionCalled = false;
      mockPrisma.$transaction = async () => {
        transactionCalled = true;
      };

      const res = await service.processWebhook({
        transactionRef: 'TX-TEST-0001',
        amountVnd: 10000000,
        status: PaymentStatus.SUCCESS,
        signature: validSig,
      });

      assert.equal(res.status, PaymentStatus.SUCCESS);
      assert.equal(res.gatewayTxnId, 'VNP-ALREADY-PAID');
      assert.equal(transactionCalled, false); // Idempotent bypass!
    });

    it('cancels REQUESTED booking and releases calendar hold when payment fails or is cancelled', async () => {
      let cancelledBookingId: string | null = null;
      let releasedCalendar = false;
      let failedEventRecorded = false;

      mockPrisma.booking.update = async (args: any) => {
        cancelledBookingId = args.where.id;
        return { ...mockBooking, status: 'CANCELLED' };
      };

      mockPrisma.vehicleCalendar.updateMany = async () => {
        releasedCalendar = true;
        return { count: 1 };
      };

      mockPrisma.bookingEvent.create = async (args: any) => {
        if (args.data.eventType === 'PAYMENT_FAILED') failedEventRecorded = true;
        return { id: 'evt-failed' };
      };

      const validSig = computePaymentSignature('TX-TEST-0001', 10000000, PaymentStatus.FAILED);

      const res = await service.processWebhook({
        transactionRef: 'TX-TEST-0001',
        amountVnd: 10000000,
        status: PaymentStatus.FAILED,
        signature: validSig,
      });

      assert.equal(res.status, PaymentStatus.FAILED);
      assert.equal(cancelledBookingId, BOOKING_ID);
      assert.equal(releasedCalendar, true);
      assert.equal(failedEventRecorded, true);
    });
  });

  describe('simulatePayment', () => {
    it('rejects a different renter before processing a payment', async () => {
      await assert.rejects(
        service.simulatePayment(
          { transactionRef: mockPayment.transactionRef, status: PaymentStatus.SUCCESS },
          ACTOR_OWNER,
        ),
        ForbiddenException,
      );
    });

    it('does not invent a payment for an unknown reference', async () => {
      mockPrisma.payment.create = async () =>
        assert.fail('Simulation must not create payment intents');
      await assert.rejects(
        service.simulatePayment(
          { transactionRef: 'unknown', status: PaymentStatus.SUCCESS },
          ACTOR_RENTER,
        ),
        NotFoundException,
      );
    });

    it('disables simulation in production before querying payments', async () => {
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        mockPrisma.payment.findUnique = async () => assert.fail('Production must not simulate');
        await assert.rejects(
          service.simulatePayment(
            { transactionRef: mockPayment.transactionRef, status: PaymentStatus.SUCCESS },
            ACTOR_RENTER,
          ),
          (error: any) => error.getResponse().code === 'SANDBOX_DISABLED',
        );
      } finally {
        if (previous === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previous;
      }
    });
    it('simulates payment successfully by computing signature and executing webhook', async () => {
      const res = await service.simulatePayment(
        {
          transactionRef: 'TX-TEST-0001',
          status: PaymentStatus.SUCCESS,
        },
        ACTOR_RENTER,
      );

      assert.equal(res.status, PaymentStatus.SUCCESS);
      assert.ok(res.gatewayTxnId?.startsWith('SIM-'));
    });
  });

  describe('getPaymentByRef', () => {
    it('rejects 403 if unrelated user queries payment', async () => {
      await assert.rejects(
        () => service.getPaymentByRef('TX-TEST-0001', THIRD_PARTY),
        (err: any) => err instanceof ForbiddenException,
      );
    });

    it('allows renter to view payment details', async () => {
      const res = await service.getPaymentByRef('TX-TEST-0001', ACTOR_RENTER);
      assert.equal(res.transactionRef, 'TX-TEST-0001');
      assert.equal(res.amountVnd, 10000000);
    });
  });

  describe('settleDeposit', () => {
    const completedBooking = {
      id: BOOKING_ID,
      renterId: ACTOR_RENTER,
      ownerId: ACTOR_OWNER,
      status: 'COMPLETED',
      pricingSnapshot: {
        depositVnd: BigInt(10000000),
      },
      inspections: [
        { type: InspectionType.CHECK_IN, fuelPercent: 90 },
        { type: InspectionType.CHECK_OUT, fuelPercent: 80 }, // 10% shortfall = 300,000 VND
      ],
      events: [],
      payments: [],
    };

    it('rejects 404 if booking not found', async () => {
      mockPrisma.booking.findUnique = async () => null;

      await assert.rejects(
        () => service.settleDeposit('non-existent', ACTOR_OWNER, {}),
        (err: any) =>
          err instanceof NotFoundException && (err.getResponse() as any)?.code === 'NOT_FOUND',
      );
    });

    it('rejects 403 if requester is not the vehicle owner', async () => {
      mockPrisma.booking.findUnique = async () => completedBooking;

      await assert.rejects(
        () => service.settleDeposit(BOOKING_ID, ACTOR_RENTER, {}),
        (err: any) =>
          err instanceof ForbiddenException && (err.getResponse() as any)?.code === 'FORBIDDEN',
      );
    });

    it('rejects 409 if booking is not COMPLETED', async () => {
      mockPrisma.booking.findUnique = async () => ({
        ...completedBooking,
        status: 'IN_PROGRESS',
      });

      await assert.rejects(
        () => service.settleDeposit(BOOKING_ID, ACTOR_OWNER, {}),
        (err: any) =>
          err instanceof ConflictException &&
          (err.getResponse() as any)?.code === 'INVALID_BOOKING_STATUS',
      );
    });

    it('calculates fuel shortfall (10% * 30k = 300k), cleaning fee, creates REFUND payment and notifies parties', async () => {
      let createdPayment: any = null;
      let createdEvent: any = null;
      const createdNotifications: any[] = [];

      mockPrisma.booking.findUnique = async () => completedBooking;

      mockPrisma.payment.create = async (args: any) => {
        createdPayment = args.data;
        return { id: 'refund-p-1', ...args.data };
      };

      mockPrisma.bookingEvent.create = async (args: any) => {
        createdEvent = args.data;
        return { id: 'evt-settled', createdAt: new Date(), ...args.data };
      };

      mockPrisma.notification.create = async (args: any) => {
        createdNotifications.push(args.data);
        return { id: `notif-${createdNotifications.length}`, ...args.data };
      };

      const res = await service.settleDeposit(BOOKING_ID, ACTOR_OWNER, {
        cleaningFeeVnd: 100000,
        otherSurchargeVnd: 0,
        damageNotes: 'Khấu trừ 10% xăng và rửa xe',
      });

      assert.equal(res.bookingId, BOOKING_ID);
      assert.equal(res.depositVnd, 10000000);
      assert.equal(res.breakdown.fuelShortfallPercent, 10);
      assert.equal(res.breakdown.fuelSurchargeVnd, 300000);
      assert.equal(res.breakdown.cleaningFeeVnd, 100000);
      assert.equal(res.breakdown.totalSurchargesVnd, 400000);
      assert.equal(res.refundAmountVnd, 9600000); // 10M - 400k
      assert.equal(res.status, 'SETTLED');
      assert.ok(res.refundTransactionRef?.startsWith('REFUND-'));

      // Check DB records
      assert.equal(createdPayment.amountVnd, BigInt(9600000));
      assert.equal(createdPayment.paymentType, PaymentType.REFUND);
      assert.equal(createdPayment.status, PaymentStatus.SUCCESS);
      assert.equal(createdEvent.eventType, 'DEPOSIT_SETTLED');
      assert.equal(createdNotifications.length, 2);
      const recipientIds = createdNotifications.map((n) => n.userId);
      assert.ok(recipientIds.includes(ACTOR_RENTER));
      assert.ok(recipientIds.includes(ACTOR_OWNER));
    });

    it('returns existing settlement idempotently if already settled', async () => {
      const alreadySettledBooking = {
        ...completedBooking,
        events: [
          {
            id: 'evt-already-settled',
            eventType: 'DEPOSIT_SETTLED',
            createdAt: new Date(),
            reason: JSON.stringify({
              depositVnd: 10000000,
              breakdown: {
                fuelShortfallPercent: 10,
                fuelUnitPriceVnd: 30000,
                fuelSurchargeVnd: 300000,
                cleaningFeeVnd: 100000,
                otherSurchargeVnd: 0,
                totalSurchargesVnd: 400000,
                damageNotes: 'Đã quyết toán trước đó',
              },
              refundAmountVnd: 9600000,
              refundTransactionRef: 'REFUND-PREV-12345',
            }),
          },
        ],
      };

      mockPrisma.booking.findUnique = async () => alreadySettledBooking;

      const res = await service.settleDeposit(BOOKING_ID, ACTOR_OWNER, {});
      assert.equal(res.status, 'SETTLED');
      assert.equal(res.refundAmountVnd, 9600000);
      assert.equal(res.refundTransactionRef, 'REFUND-PREV-12345');
    });
  });

  describe('getDepositSettlement', () => {
    it('rejects 403 if unrelated user queries settlement', async () => {
      mockPrisma.booking.findUnique = async () => ({
        id: BOOKING_ID,
        renterId: ACTOR_RENTER,
        ownerId: ACTOR_OWNER,
        events: [],
      });

      await assert.rejects(
        () => service.getDepositSettlement(BOOKING_ID, THIRD_PARTY),
        (err: any) =>
          err instanceof ForbiddenException && (err.getResponse() as any)?.code === 'FORBIDDEN',
      );
    });

    it('returns PENDING preview for renter before owner settles', async () => {
      mockPrisma.booking.findUnique = async () => ({
        id: BOOKING_ID,
        renterId: ACTOR_RENTER,
        ownerId: ACTOR_OWNER,
        pricingSnapshot: { depositVnd: BigInt(10000000) },
        inspections: [
          { type: InspectionType.CHECK_IN, fuelPercent: 90 },
          { type: InspectionType.CHECK_OUT, fuelPercent: 85 }, // 5% = 150k
        ],
        events: [],
      });

      const res = await service.getDepositSettlement(BOOKING_ID, ACTOR_RENTER);
      assert.equal(res.status, 'PENDING');
      assert.equal(res.breakdown.fuelShortfallPercent, 5);
      assert.equal(res.breakdown.fuelSurchargeVnd, 150000);
      assert.equal(res.refundAmountVnd, 9850000);
    });
  });
});
