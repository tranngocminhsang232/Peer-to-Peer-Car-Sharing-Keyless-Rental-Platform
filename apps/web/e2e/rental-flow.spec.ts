import { test, expect } from '@playwright/test';

test.describe('Feature: Browser integration và luồng HTTP xuyên suốt (M4-F04)', () => {
  const VEHICLE_ID = '10000000-0000-4000-8000-000000000001';
  const BOOKING_ID = '20000000-0000-4000-8000-000000000001';
  const RENTER_ID = '00000000-0000-4000-8000-000000000003';
  const OWNER_ID = '00000000-0000-4000-8000-000000000001';

  // Dynamic booking state shared across the browser lifecycle
  const bookingState = {
    id: BOOKING_ID,
    renterId: RENTER_ID,
    ownerId: OWNER_ID,
    vehicleId: VEHICLE_ID,
    status: 'REQUESTED',
    startAt: '2026-12-01T08:00:00.000Z',
    endAt: '2026-12-03T18:00:00.000Z',
    createdAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
    vehicle: {
      id: VEHICLE_ID,
      brand: 'VinFast',
      model: 'VF8 Plus',
      year: 2024,
      city: 'TP. Hồ Chí Minh',
      pricePerDayVnd: 1200000,
      ratingAverage: 5.0,
      reviewCount: 12,
      owner: {
        id: OWNER_ID,
        name: 'Trần Văn Chủ',
        phone: '0901111111',
      },
    },
    owner: {
      id: OWNER_ID,
      name: 'Trần Văn Chủ',
      phone: '0901111111',
    },
    renter: {
      id: RENTER_ID,
      name: 'Nguyễn Văn Thuê',
      phone: '0903333333',
    },
    pricingSnapshot: {
      subtotalVnd: 2400000,
      insuranceFeeVnd: 300000,
      serviceFeeVnd: 200000,
      depositVnd: 5000000,
      discountVnd: 200000,
      totalVnd: 7700000,
    },
  };

  const inspectionsList: any[] = [];
  let currentUserRole: 'RENTER' | 'OWNER' = 'RENTER';

  test.beforeAll(async ({ request }) => {
    // Chờ server Next.js khởi động và sẵn sàng nhận kết nối
    for (let attempt = 0; attempt < 30; attempt++) {
      try {
        const res = await request.get('http://localhost:3000/');
        if (res.status() > 0) break;
      } catch {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  });

  test.beforeEach(async ({ page }) => {
    // Intercept backend API routes to provide realistic contract-aligned responses
    await page.route('**/api/v1/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      const path = url.pathname;

      // 1. CSRF Token
      if (path === '/api/v1/auth/csrf') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { csrfToken: 'test-csrf-token-xyz' } }),
        });
      }

      // 2. Auth User Profile
      if (path === '/api/v1/auth/me') {
        const user =
          currentUserRole === 'RENTER'
            ? {
                id: RENTER_ID,
                name: 'Nguyễn Văn Thuê',
                email: 'renter1@carsharing.local',
                phone: '0903333333',
                role: 'RENTER',
              }
            : {
                id: OWNER_ID,
                name: 'Trần Văn Chủ',
                email: 'owner1@carsharing.local',
                phone: '0901111111',
                role: 'OWNER',
              };
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: user }),
        });
      }

      // 3. Driver License (KYC)
      if (path === '/api/v1/users/me/driver-license') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              id: 'lic-001',
              userId: RENTER_ID,
              status: 'VERIFIED',
              licenseNumber: '51K-123456789',
              fullName: 'Nguyễn Văn Thuê',
              verifiedAt: '2026-11-20T00:00:00.000Z',
            },
          }),
        });
      }

      // 4. Vehicle Details
      if (path === `/api/v1/vehicles/${VEHICLE_ID}`) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              id: VEHICLE_ID,
              brand: 'VinFast',
              model: 'VF8 Plus',
              year: 2024,
              carType: 'SUV',
              transmission: 'AUTO',
              seats: 5,
              city: 'TP. Hồ Chí Minh',
              pickupAddress: '123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
              pricePerDayVnd: 1200000,
              ratingAverage: 5.0,
              reviewCount: 12,
              status: 'PUBLISHED',
              keylessSupported: true,
              description: 'Xe điện cao cấp VinFast VF8 Plus nội thất da sang trọng',
              photos: ['/images/vehicles/vf8-1.jpg'],
              amenities: ['GPS', 'Bluetooth', 'Camera lùi', 'Cửa sổ trời'],
              owner: {
                id: OWNER_ID,
                name: 'Trần Văn Chủ',
                phone: '0901111111',
              },
            },
          }),
        });
      }

      // 5. Pricing Preview / Quote
      if (path.includes('/pricing-preview') || path === '/api/v1/pricing/quote') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              quoteId: 'quote-123',
              pricingVersion: 'daily-v1',
              depositVnd: 5000000,
              totalVnd: 7700000,
              breakdown: {
                subtotalVnd: 2400000,
                insuranceFeeVnd: 300000,
                serviceFeeVnd: 200000,
                depositVnd: 5000000,
                discountVnd: 200000,
                totalVnd: 7700000,
              },
            },
          }),
        });
      }

      // 6. Create Booking
      if (path === '/api/v1/bookings' && method === 'POST') {
        bookingState.status = 'REQUESTED';
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ data: bookingState }),
        });
      }

      // 7. Booking Details
      if (path === `/api/v1/bookings/${BOOKING_ID}` && method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: bookingState }),
        });
      }

      // 8. Owner Bookings List
      if (path === '/api/v1/bookings' && method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: [bookingState],
            meta: { total: 1, page: 1, pageSize: 10 },
          }),
        });
      }

      // 9. Approve Booking
      if (path === `/api/v1/bookings/${BOOKING_ID}/approve` && method === 'POST') {
        bookingState.status = 'APPROVED';
        bookingState.updatedAt = new Date().toISOString();
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: bookingState }),
        });
      }

      // 10. Inspections List / Details
      if (path === `/api/v1/bookings/${BOOKING_ID}/inspections` && method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: inspectionsList }),
        });
      }

      if (path === `/api/v1/bookings/${BOOKING_ID}/inspections` && method === 'PUT') {
        const payload = JSON.parse(route.request().postData() || '{}');
        const inspection = {
          id: `ins-${payload.type}`,
          bookingId: BOOKING_ID,
          type: payload.type,
          odometerKm: payload.odometerKm,
          fuelPercent: payload.fuelPercent,
          damageNotes: payload.damageNotes,
          acknowledged: false,
          version: payload.version || 1,
          photos: payload.photos || [],
          createdAt: new Date().toISOString(),
        };
        const existingIdx = inspectionsList.findIndex((i) => i.type === payload.type);
        if (existingIdx >= 0) {
          inspectionsList[existingIdx] = inspection;
        } else {
          inspectionsList.push(inspection);
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: inspection }),
        });
      }

      if (path.includes('/finalize') && method === 'POST') {
        const type = path.includes('CHECK_IN') ? 'CHECK_IN' : 'CHECK_OUT';
        const item = inspectionsList.find((i) => i.type === type);
        if (item) {
          item.acknowledged = true;
          item.acknowledgedAt = new Date().toISOString();
        }
        if (type === 'CHECK_OUT') {
          bookingState.status = 'COMPLETED';
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: item }),
        });
      }

      // 11. Keyless Simulator Operation
      if (path === `/api/v1/bookings/${BOOKING_ID}/keyless-operations` && method === 'POST') {
        const payload = JSON.parse(route.request().postData() || '{}');
        if (payload.action === 'UNLOCK') {
          bookingState.status = 'IN_PROGRESS';
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              id: 'op-001',
              bookingId: BOOKING_ID,
              action: payload.action,
              status: 'SUCCESS',
              telemetry: { doorLocked: payload.action === 'LOCK' },
              createdAt: new Date().toISOString(),
            },
          }),
        });
      }

      // 12. Deposit Settlement
      if (path.includes('/settlement')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              bookingId: BOOKING_ID,
              depositVnd: 5000000,
              refundAmountVnd: 5000000,
              status: 'COMPLETED',
              breakdown: {
                cleaningFeeVnd: 0,
                otherSurchargeVnd: 0,
                damageNotes: 'Xe nguyên vẹn, không phát sinh phụ phí',
              },
            },
          }),
        });
      }

      // 13. Review Submission
      if (path === `/api/v1/bookings/${BOOKING_ID}/reviews` || path.includes('/review')) {
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              id: 'rev-001',
              bookingId: BOOKING_ID,
              score: 5,
              comment: 'Xe chạy rất êm, sạch sẽ, chủ xe giao xe đúng giờ và nhiệt tình!',
            },
          }),
        });
      }

      return route.continue();
    });
  });

  test('Scenario: Luồng người thuê và chủ xe - Full Browser Journey', async ({ page }) => {
    // -------------------------------------------------------------------------
    // Phase 1: Renter views Vehicle Details & Calculates Pricing Quote
    // -------------------------------------------------------------------------
    currentUserRole = 'RENTER';
    await page.goto(`/vehicles/${VEHICLE_ID}`);
    await page.waitForLoadState('networkidle');

    // Verify Vehicle Title, Specs and Pricing Widget
    await expect(page.locator('h1')).toContainText('VinFast VF8 Plus');
    await expect(page.getByText('📍 TP. Hồ Chí Minh')).toBeVisible();

    // Click "Tiến hành đặt xe"
    const rentBtn = page.locator('#proceed-booking-btn');
    await expect(rentBtn).toBeVisible();
    await rentBtn.click();

    // -------------------------------------------------------------------------
    // Phase 2: Checkout & Booking Submission
    // -------------------------------------------------------------------------
    await page.waitForURL('**/checkout**');
    await page.waitForLoadState('networkidle');

    // Verify checkout page loaded and booking button is enabled (KYC verified)
    await expect(
      page.getByRole('heading', { name: /Xác nhận đặt xe & Thanh toán/i }),
    ).toBeVisible();
    const confirmBtn = page.getByRole('button', { name: /Xác nhận đặt xe ngay/i });
    await expect(confirmBtn).toBeEnabled();
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();

    // -------------------------------------------------------------------------
    // Phase 3: Renter views Trip Details (Status: REQUESTED)
    // -------------------------------------------------------------------------
    await page.waitForURL(`**/trips/${BOOKING_ID}**`);
    await page.waitForLoadState('networkidle');

    // UI reflects pending owner approval badge
    await expect(page.getByText(/Đang chờ chủ xe duyệt/i)).toBeVisible();
    await expect(page.getByText(/VinFast VF8 Plus/i).first()).toBeVisible();

    // -------------------------------------------------------------------------
    // Phase 4: Owner Portal - Review and Approve Booking Request
    // -------------------------------------------------------------------------
    currentUserRole = 'OWNER';
    await page.goto('/owner/requests');
    await page.waitForLoadState('networkidle');

    // Locate booking request and approve
    const approveBtn = page.getByRole('button', { name: /Duyệt cho thuê/i }).first();
    await expect(approveBtn).toBeVisible();
    await approveBtn.click();

    // Verify approval success message
    await expect(page.getByText(/Đã phê duyệt yêu cầu đặt xe thành công/i)).toBeVisible();

    // -------------------------------------------------------------------------
    // Phase 5: Renter Check-In Inspection (G4-01)
    // -------------------------------------------------------------------------
    currentUserRole = 'RENTER';
    await page.goto(`/trips/${BOOKING_ID}/inspection`);
    await page.waitForLoadState('networkidle');

    // Fill Check-in Odometer and Notes
    const odoInput = page.locator('input[type="number"]').first();
    await odoInput.fill('15420');

    const notesInput = page.locator('textarea').first();
    await notesInput.fill('Xe sạch sẽ, ngoại thất không trầy xước.');

    // Save temporary inspection
    const saveBtn = page.getByRole('button', { name: /Lưu tạm biên bản/i });
    await saveBtn.click();
    await expect(page.getByText(/Đã lưu thông tin kiểm tra xe tạm tính/i)).toBeVisible();

    // Finalize Check-in Inspection
    const finalizeBtn = page.getByRole('button', { name: /Chốt và nghiệm thu hoàn tất/i });
    await finalizeBtn.click();
    await expect(
      page.getByText(/Đã nghiệm thu và chốt biên bản Nhận xe thành công/i),
    ).toBeVisible();

    // -------------------------------------------------------------------------
    // Phase 6: Keyless Remote Unlock (G4-02 IoT Simulator)
    // -------------------------------------------------------------------------
    await page.goto(`/trips/${BOOKING_ID}/keyless`);
    await page.waitForLoadState('networkidle');

    // Verify initial door locked state
    await expect(page.getByText(/Trạng thái xe: Đang Khóa/i)).toBeVisible();

    // Click Unlock
    const unlockBtn = page.getByRole('button', { name: /Mở khóa xe/i });
    await expect(unlockBtn).toBeEnabled();
    await unlockBtn.click();

    // Verify virtual door unlocked and IoT simulator 200 OK telemetry log
    await expect(page.getByText(/Trạng thái xe: Đang Mở Khóa/i)).toBeVisible();
    await expect(page.getByText(/Gửi lệnh MỞ KHÓA CỬA thành công/i)).toBeVisible();

    // -------------------------------------------------------------------------
    // Phase 7: Renter Check-Out Inspection & Finalization
    // -------------------------------------------------------------------------
    await page.goto(`/trips/${BOOKING_ID}/inspection`);
    await page.waitForLoadState('networkidle');

    // Switch to Check-Out Tab
    const checkOutTab = page.getByRole('button', { name: /Biên bản Trả xe/i });
    await checkOutTab.click();

    // Enter ending odometer (15650 km >= 15420 km satisfying BR-10)
    const odoOutInput = page.locator('input[type="number"]').first();
    await odoOutInput.fill('15650');

    // Save & Finalize Check-out
    await saveBtn.click();
    await finalizeBtn.click();
    await expect(page.getByText(/Đã nghiệm thu và chốt biên bản Trả xe thành công/i)).toBeVisible();

    // -------------------------------------------------------------------------
    // Phase 8: Deposit Settlement Summary (G5-02)
    // -------------------------------------------------------------------------
    await page.goto(`/trips/${BOOKING_ID}/settlement`);
    await page.waitForLoadState('networkidle');

    // Verify deposit refund amount
    await expect(page.getByText(/5.000.000 đ/).first()).toBeVisible();
    await expect(page.getByText(/COMPLETED/i)).toBeVisible();

    // -------------------------------------------------------------------------
    // Phase 9: Two-Way Review Submission (G5-03)
    // -------------------------------------------------------------------------
    await page.goto(`/trips/${BOOKING_ID}/review`);
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('5 / 5 sao')).toBeVisible();

    const submitReviewBtn = page.getByRole('button', { name: /Gửi đánh giá chuyến đi/i });
    await submitReviewBtn.click();

    // Review successfully submitted and redirects back to trip page
    await page.waitForURL(`**/trips/${BOOKING_ID}**`);
  });

  test('Scenario: Edge case validation - Checkout prevents booking without terms agreement', async ({
    page,
  }) => {
    currentUserRole = 'RENTER';
    await page.goto(
      `/checkout?vehicleId=${VEHICLE_ID}&startAt=2026-12-01T08:00:00.000Z&endAt=2026-12-03T18:00:00.000Z&expectedTotalVnd=7700000`,
    );
    await page.waitForLoadState('networkidle');

    // Uncheck terms agreement
    const termsCheckbox = page.locator('input[type="checkbox"]').first();
    await termsCheckbox.uncheck();

    // Verify submit button is disabled
    const submitBtn = page.getByRole('button', { name: /Xác nhận đặt xe ngay/i });
    await expect(submitBtn).toBeDisabled();
  });
});
