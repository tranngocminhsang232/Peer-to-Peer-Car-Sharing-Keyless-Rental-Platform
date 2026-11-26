import { test, expect } from '@playwright/test';

test.describe('Feature: UI regression, responsive và accessibility (M4-F05)', () => {
  const VEHICLE_ID = '10000000-0000-4000-8000-000000000001';
  const BOOKING_ID = '20000000-0000-4000-8000-000000000001';
  const RENTER_ID = '00000000-0000-4000-8000-000000000003';
  const OWNER_ID = '00000000-0000-4000-8000-000000000001';

  // Dynamic server mock states
  let currentUser: any = null;
  let loginFailCount = 0;
  let registerConflictCount = 0;
  let bookingConflictCount = 0;
  let cancelConflictCount = 0;
  let isBookingCancelled = false;

  const vehicleFixture = {
    id: VEHICLE_ID,
    brand: 'VinFast',
    model: 'VF8 Plus',
    year: 2024,
    transmission: 'AUTOMATIC',
    seatCount: 5,
    fuelType: 'ELECTRIC',
    batteryCapacityKwh: 87.7,
    rangeKm: 420,
    pricePerDayVnd: 1200000,
    depositVnd: 5000000,
    insurancePerDayVnd: 150000,
    city: 'TP. Hồ Chí Minh',
    address: 'Vinhomes Central Park, Bình Thạnh',
    ratingAverage: 4.95,
    reviewCount: 24,
    hasKeyless: true,
    instantBooking: true,
    status: 'ACTIVE',
    owner: {
      id: OWNER_ID,
      name: 'Trần Văn Chủ',
      phone: '0901111111',
    },
    images: ['/images/vehicle-default.jpg'],
  };

  const getBookingFixture = () => ({
    id: BOOKING_ID,
    renterId: RENTER_ID,
    ownerId: OWNER_ID,
    vehicleId: VEHICLE_ID,
    status: isBookingCancelled ? 'CANCELLED' : 'REQUESTED',
    startAt: '2026-12-01T08:00:00.000Z',
    endAt: '2026-12-03T18:00:00.000Z',
    createdAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
    vehicle: vehicleFixture,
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
  });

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
    // Reset mock flags
    currentUser = null;
    loginFailCount = 0;
    registerConflictCount = 0;
    bookingConflictCount = 0;
    cancelConflictCount = 0;
    isBookingCancelled = false;

    // Intercept backend API routes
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
        if (!currentUser) {
          return route.fulfill({
            status: 401,
            contentType: 'application/json',
            body: JSON.stringify({
              error: { code: 'UNAUTHORIZED', message: 'Chưa đăng nhập' },
            }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: currentUser }),
        });
      }

      // 3. Login
      if (path === '/api/v1/auth/login' && method === 'POST') {
        if (loginFailCount > 0) {
          loginFailCount--;
          return route.fulfill({
            status: 401,
            contentType: 'application/json',
            body: JSON.stringify({
              error: {
                code: 'UNAUTHORIZED',
                message: 'Email hoặc mật khẩu không chính xác.',
              },
            }),
          });
        }
        currentUser = {
          id: RENTER_ID,
          name: 'Nguyễn Văn Thuê',
          email: 'renter1@carsharing.local',
          phone: '0903333333',
          role: 'RENTER',
          kycStatus: 'VERIFIED',
        };
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { user: currentUser, accessToken: 'jwt-access-token-123' },
          }),
        });
      }

      // 4. Register
      if (path === '/api/v1/auth/register' && method === 'POST') {
        if (registerConflictCount > 0) {
          registerConflictCount--;
          return route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify({
              error: {
                code: 'EMAIL_ALREADY_EXISTS',
                message: 'Email này đã được sử dụng bởi tài khoản khác.',
              },
            }),
          });
        }
        const postData = route.request().postDataJSON() || {};
        currentUser = {
          id: 'user-new-id-999',
          name: postData.name || 'Người dùng mới',
          email: postData.email,
          phone: postData.phone || '0909999999',
          role: 'RENTER',
          kycStatus: 'PENDING',
        };
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { user: currentUser, accessToken: 'jwt-access-token-new' },
          }),
        });
      }

      // 5. Driver License (KYC)
      if (path === '/api/v1/users/me/driver-license') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              id: 'dl-test-1',
              status: 'VERIFIED',
              fullName: 'NGUYEN VAN THUE',
              licenseNumber: 'B2-88889999',
            },
          }),
        });
      }

      // 6. Vehicles Search & Detail
      if (path === '/api/v1/vehicles' && method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: [vehicleFixture],
            meta: {
              total: 1,
              page: 1,
              pageSize: 10,
              totalPages: 1,
            },
          }),
        });
      }
      if (path === `/api/v1/vehicles/${VEHICLE_ID}` && method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: vehicleFixture }),
        });
      }

      // 6b. Pricing Preview Quote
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

      // 7. Booking Creation
      if (path === '/api/v1/bookings' && method === 'POST') {
        if (bookingConflictCount > 0) {
          bookingConflictCount--;
          return route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify({
              error: {
                code: 'BOOKING_CONFLICT',
                message: 'Khoảng thời gian này xe đã có khách khác đặt trước.',
              },
            }),
          });
        }
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ data: getBookingFixture() }),
        });
      }

      // 8. Booking Details & Cancel
      if (path === `/api/v1/bookings/${BOOKING_ID}/cancel` && method === 'POST') {
        if (cancelConflictCount > 0) {
          cancelConflictCount--;
          return route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify({
              error: {
                code: 'INVALID_STATUS',
                message: 'Không thể hủy chuyến khi sắp tới giờ nhận xe.',
              },
            }),
          });
        }
        isBookingCancelled = true;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: getBookingFixture() }),
        });
      }

      if (path === `/api/v1/bookings/${BOOKING_ID}` && method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: getBookingFixture() }),
        });
      }

      // Default fallback
      return route.continue();
    });
  });

  // ===========================================================================
  // SCENARIO 1: Responsive Layout & No Horizontal Overflow
  // ===========================================================================
  test.describe('Scenario: Responsive layout không tràn ngang trên các viewport', () => {
    const targetViewports = [
      { name: 'Desktop', width: 1280, height: 800 },
      { name: 'Tablet', width: 768, height: 1024 },
      { name: 'Mobile', width: 375, height: 667 },
    ];

    for (const vp of targetViewports) {
      test(`Kiểm tra giao diện trên ${vp.name} (${vp.width}x${vp.height}) không bị tràn ngang`, async ({
        page,
      }) => {
        // Authenticate user for access to protected views
        currentUser = {
          id: RENTER_ID,
          name: 'Nguyễn Văn Thuê',
          email: 'renter1@carsharing.local',
          phone: '0903333333',
          role: 'RENTER',
          kycStatus: 'VERIFIED',
        };

        await page.setViewportSize({ width: vp.width, height: vp.height });

        // 1. Kiểm tra Trang chủ (Home)
        await page.goto('/');
        await expect(page.locator('h1, h2').first()).toBeVisible();
        const homeNoOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(homeNoOverflow).toBe(true);

        // 2. Kiểm tra Trang chi tiết xe (Vehicle Details)
        await page.goto(`/vehicles/${VEHICLE_ID}`);
        await expect(page.locator('h1:has-text("VinFast VF8 Plus")')).toBeVisible();
        const vehicleNoOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(vehicleNoOverflow).toBe(true);
        // Thao tác nút đặt xe vẫn dùng được trên mobile/tablet
        await expect(page.locator('#proceed-booking-btn')).toBeVisible();

        // 3. Kiểm tra Trang thanh toán (Checkout)
        await page.goto(
          `/checkout?vehicleId=${VEHICLE_ID}&startAt=2026-12-01T08:00:00.000Z&endAt=2026-12-03T18:00:00.000Z&insurancePackage=STANDARD&expectedTotalVnd=2500000`,
        );
        await expect(page.locator('h1:has-text("Xác nhận đặt xe")')).toBeVisible();
        const checkoutNoOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(checkoutNoOverflow).toBe(true);
        await expect(page.locator('#checkout-submit-btn')).toBeVisible();

        // 4. Kiểm tra Trang chi tiết chuyến đi (Trip Details)
        await page.goto(`/trips/${BOOKING_ID}`);
        await expect(page.locator('h1:has-text("Chi tiết chuyến")')).toBeVisible();
        const tripNoOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(tripNoOverflow).toBe(true);
      });
    }
  });

  // ===========================================================================
  // SCENARIO 2: Khả năng truy cập modal (Focus Trap, Escape, Trả focus)
  // ===========================================================================
  test.describe('Scenario: Khả năng truy cập modal (Focus trap, Escape, Trả focus)', () => {
    test('AuthModal: bẫy focus (Tab/Shift+Tab), đóng modal bằng phím Escape và hoàn trả focus', async ({
      page,
    }) => {
      // Bắt đầu với trạng thái chưa đăng nhập
      currentUser = null;
      await page.goto('/');

      // 1. Trigger modal mở từ nút đăng nhập
      const loginTrigger = page.locator('#nav-login-btn');
      await expect(loginTrigger).toBeVisible();
      await loginTrigger.focus();
      await loginTrigger.click();

      // Modal hiển thị
      const modal = page.locator('#auth-modal-content');
      await expect(modal).toBeVisible();
      await expect(modal).toHaveAttribute('role', 'dialog');
      await expect(modal).toHaveAttribute('aria-modal', 'true');

      // 2. Kiểm tra focus đã được kích hoạt bên trong dialog
      const isFocusedInside = await page.evaluate(() => {
        const dialog = document.getElementById('auth-modal-content');
        return dialog !== null && dialog.contains(document.activeElement);
      });
      expect(isFocusedInside).toBe(true);

      // 3. Kiểm tra Focus trap với phím Tab (Forward cycling)
      // Tìm danh sách tất cả các selector focusable trong dialog
      const focusableCount = await page.evaluate(() => {
        const dialog = document.getElementById('auth-modal-content');
        if (!dialog) return 0;
        const selector =
          'a[href], summary, button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
        return Array.from(dialog.querySelectorAll(selector)).filter(
          (node: any) => node.getClientRects().length > 0,
        ).length;
      });
      expect(focusableCount).toBeGreaterThan(3);

      // Nhấn Tab liên tục vượt qua toàn bộ số lượng phần tử focusable để kiểm tra vòng lặp
      for (let i = 0; i < focusableCount + 2; i++) {
        await page.keyboard.press('Tab');
        const activeInside = await page.evaluate(() => {
          const dialog = document.getElementById('auth-modal-content');
          return dialog !== null && dialog.contains(document.activeElement);
        });
        expect(activeInside).toBe(true);
      }

      // 4. Kiểm tra Focus trap với Shift+Tab (Backward cycling)
      // Focus vào phần tử đầu tiên (nút đóng ×)
      await page.locator('#auth-modal-close-btn').focus();
      // Nhấn Shift+Tab để kiểm tra con trỏ nhảy xuống phần tử cuối cùng bên trong dialog
      await page.keyboard.press('Shift+Tab');
      const shiftTabInside = await page.evaluate(() => {
        const dialog = document.getElementById('auth-modal-content');
        return dialog !== null && dialog.contains(document.activeElement);
      });
      expect(shiftTabInside).toBe(true);

      // 5. Đóng modal bằng phím Escape
      await page.keyboard.press('Escape');
      await expect(modal).not.toBeVisible();

      // 6. Hoàn trả focus về trigger ban đầu (#nav-login-btn)
      const restoredActiveId = await page.evaluate(() => document.activeElement?.id);
      expect(restoredActiveId).toBe('nav-login-btn');
    });

    test('CancelBookingModal: bẫy focus trong modal hủy và trả focus khi đóng', async ({
      page,
    }) => {
      // Đăng nhập vai trò khách thuê
      currentUser = {
        id: RENTER_ID,
        name: 'Nguyễn Văn Thuê',
        email: 'renter1@carsharing.local',
        phone: '0903333333',
        role: 'RENTER',
        kycStatus: 'VERIFIED',
      };

      await page.goto(`/trips/${BOOKING_ID}`);

      // 1. Mở modal hủy chuyến
      const cancelTrigger = page.locator('#cancel-booking-btn');
      await expect(cancelTrigger).toBeVisible();
      await cancelTrigger.focus();
      await cancelTrigger.click();

      // Modal hiển thị
      const cancelModal = page.locator('#cancel-modal-content');
      await expect(cancelModal).toBeVisible();
      await expect(cancelModal).toHaveAttribute('role', 'dialog');

      // 2. Focus trap bên trong modal hủy
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('Tab');
        const activeInside = await page.evaluate(() => {
          const dialog = document.getElementById('cancel-modal-content');
          return dialog !== null && dialog.contains(document.activeElement);
        });
        expect(activeInside).toBe(true);
      }

      // 3. Đóng bằng Escape
      await page.keyboard.press('Escape');
      await expect(cancelModal).not.toBeVisible();

      // 4. Trả focus về nút #cancel-booking-btn
      const restoredId = await page.evaluate(() => document.activeElement?.id);
      expect(restoredId).toBe('cancel-booking-btn');
    });
  });

  // ===========================================================================
  // SCENARIO 3: Lỗi biểu mẫu & Khắc phục nhập lại (Form Errors & Retry)
  // ===========================================================================
  test.describe('Scenario: Xử lý lỗi biểu mẫu validation và xung đột (400/409)', () => {
    test('Biểu mẫu đăng nhập: báo lỗi 401 khi sai mật khẩu và cho phép nhập lại thành công', async ({
      page,
    }) => {
      currentUser = null;
      await page.goto('/');

      // Mở modal đăng nhập
      await page.locator('#nav-login-btn').click();
      await expect(page.locator('#auth-modal-content')).toBeVisible();

      // Thiết lập giả lập lần đầu trả về 401 lỗi xác thực
      loginFailCount = 1;

      // Điền thông tin sai
      await page.locator('#auth-email-input').fill('renter1@carsharing.local');
      await page.locator('#auth-password-input').fill('SaiMatKhau123!');
      await page.locator('#auth-submit-btn').click();

      // Kiểm tra thông báo lỗi hiển thị rõ ràng
      const alert = page.locator('#auth-error-alert');
      await expect(alert).toBeVisible();
      await expect(alert).toHaveAttribute('role', 'alert');
      await expect(alert).toContainText('Email hoặc mật khẩu không chính xác.');

      // Người dùng sửa lại mật khẩu đúng và gửi lại
      await page.locator('#auth-password-input').fill('DemoPassword123!');
      await page.locator('#auth-submit-btn').click();

      // Đăng nhập thành công, modal tự đóng
      await expect(page.locator('#auth-modal-content')).not.toBeVisible();
      // Header chuyển sang hiển thị trạng thái đã đăng nhập
      await expect(page.locator('#user-menu-trigger')).toBeVisible();
    });

    test('Biểu mẫu đăng ký: kiểm tra lỗi mật khẩu không khớp và lỗi 409 xung đột email', async ({
      page,
    }) => {
      currentUser = null;
      await page.goto('/');

      await page.locator('#nav-login-btn').click();
      await expect(page.locator('#auth-modal-content')).toBeVisible();

      // Chuyển sang tab Đăng ký
      await page.locator('#auth-tab-register').click();

      // 1. Kiểm tra validation client: Mật khẩu xác nhận chưa khớp
      await page.locator('#auth-name-input').fill('Nguyễn Văn Thuê');
      await page.locator('#auth-phone-input').fill('0909123456');
      await page.locator('#auth-email-input').fill('user.existing@carsharing.local');
      await page.locator('#auth-password-input').fill('StrongPassword123!');
      await page.locator('#auth-confirm-input').fill('KhongKhopMatKhau123!');
      await page.locator('#auth-submit-btn').click();

      // Kiểm tra thông báo lỗi validation hiển thị
      const alert = page.locator('#auth-error-alert');
      await expect(alert).toBeVisible();
      await expect(alert).toContainText('Mật khẩu xác nhận chưa khớp.');

      // 2. Sửa mật khẩu cho khớp, nhưng server trả về 409 Email đã tồn tại
      registerConflictCount = 1;
      await page.locator('#auth-confirm-input').fill('StrongPassword123!');
      await page.locator('#auth-submit-btn').click();

      // Báo lỗi xung đột 409
      await expect(alert).toBeVisible();
      await expect(alert).toContainText('Email này đã được sử dụng bởi tài khoản khác.');

      // 3. Sửa email thành email mới và đăng ký thành công
      await page.locator('#auth-email-input').fill('user.brandnew@carsharing.local');
      await page.locator('#auth-submit-btn').click();

      // Đăng ký thành công, modal đóng
      await expect(page.locator('#auth-modal-content')).not.toBeVisible();
      await expect(page.locator('#user-menu-trigger')).toBeVisible();
    });

    test('Biểu mẫu đặt xe (Checkout): báo lỗi 409 khi xung đột lịch và cho phép thử lại', async ({
      page,
    }) => {
      currentUser = {
        id: RENTER_ID,
        name: 'Nguyễn Văn Thuê',
        email: 'renter1@carsharing.local',
        phone: '0903333333',
        role: 'RENTER',
        kycStatus: 'VERIFIED',
      };

      await page.goto(
        `/checkout?vehicleId=${VEHICLE_ID}&startAt=2026-12-01T08:00:00.000Z&endAt=2026-12-03T18:00:00.000Z&insurancePackage=STANDARD&expectedTotalVnd=2500000`,
      );

      // 1. Giả lập lần đầu bị xung đột lịch 409
      bookingConflictCount = 1;

      // Nhấn xác nhận đặt xe
      const submitBtn = page.locator('#checkout-submit-btn');
      await expect(submitBtn).toBeEnabled();
      await submitBtn.click();

      // Hiển thị thông báo lỗi rõ ràng
      const errorAlert = page.locator('#checkout-error-alert');
      await expect(errorAlert).toBeVisible();
      await expect(errorAlert).toHaveAttribute('role', 'alert');
      await expect(errorAlert).toContainText('Khoảng thời gian này xe đã có khách khác đặt trước.');

      // 2. Thử lại (lần 2 thành công)
      await submitBtn.click();

      // Chuyển hướng thành công sang trang chi tiết chuyến đi
      await page.waitForURL(`**/trips/${BOOKING_ID}*`);
      await expect(page.locator('h1:has-text("Chi tiết chuyến")')).toBeVisible();
    });

    test('Biểu mẫu hủy chuyến đi: xử lý lỗi 400 và hủy thành công khi gửi lại', async ({
      page,
    }) => {
      currentUser = {
        id: RENTER_ID,
        name: 'Nguyễn Văn Thuê',
        email: 'renter1@carsharing.local',
        phone: '0903333333',
        role: 'RENTER',
        kycStatus: 'VERIFIED',
      };

      await page.goto(`/trips/${BOOKING_ID}`);

      // 1. Mở modal hủy chuyến
      await page.locator('#cancel-booking-btn').click();
      await expect(page.locator('#cancel-modal-content')).toBeVisible();

      // Giả lập server trả lỗi 400
      cancelConflictCount = 1;

      // Xác nhận hủy chuyến
      await page.locator('#cancel-modal-confirm-btn').click();

      // Hiển thị thông báo lỗi trên trang chi tiết chuyến đi
      const actionMsg = page.locator('#trip-action-msg');
      await expect(actionMsg).toBeVisible();
      await expect(actionMsg).toContainText('Không thể hủy chuyến khi sắp tới giờ nhận xe.');

      // 2. Vì modal vẫn đang mở sau khi báo lỗi, người dùng sửa lý do và gửi lại
      await page.locator('#cancel-modal-reason-select').selectOption('Lý do cá nhân khác');
      await page.locator('#cancel-modal-confirm-btn').click();

      // Modal đóng và hiển thị thành công
      await expect(page.locator('#cancel-modal-content')).not.toBeVisible();
      await expect(actionMsg).toBeVisible();
      await expect(actionMsg).toContainText('Đã hủy chuyến đi thành công!');
    });
  });
});
