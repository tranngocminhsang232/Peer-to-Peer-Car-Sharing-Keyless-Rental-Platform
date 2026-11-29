'use client';

import { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../lib/auth-context';
import {
  createBookingApi,
  createPaymentIntentApi,
  fetchVehicleDetailApi,
  fetchDriverLicense,
  fetchCsrfToken,
  type VehicleDetail,
  type DriverLicense,
} from '../../lib/api';
import { PaymentQrModal } from '../../components/PaymentQrModal';

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, csrfToken } = useAuth();

  const vehicleId = searchParams.get('vehicleId') || '';
  const startAt = searchParams.get('startAt') || '';
  const endAt = searchParams.get('endAt') || '';
  const insurancePackage =
    (searchParams.get('insurancePackage') as 'BASIC' | 'STANDARD' | 'PREMIUM') || 'BASIC';
  const expectedTotalVnd = Number(searchParams.get('expectedTotalVnd') || 0);
  const pricingVersion = searchParams.get('pricingVersion') || 'daily-v1';

  const [vehicle, setVehicle] = useState<VehicleDetail | null>(null);
  const [license, setLicense] = useState<DriverLicense | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);

  // VietQR Sandbox Payment State
  const [paymentData, setPaymentData] = useState<{
    bookingId: string;
    transactionRef: string;
    amountVnd: number;
  } | null>(null);

  useEffect(() => {
    if (!vehicleId) {
      setLoading(false);
      return;
    }

    Promise.all([
      fetchVehicleDetailApi(vehicleId).catch(() => null),
      fetchDriverLicense().catch(() => null),
    ])
      .then(([vData, licData]) => {
        if (vData) setVehicle(vData);
        if (licData) setLicense(licData);
      })
      .finally(() => setLoading(false));
  }, [vehicleId]);

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms) {
      setErrorMsg('Vui lòng đồng ý với điều khoản thuê xe và quy định hủy chuyến trước khi đặt.');
      return;
    }

    if (!user) {
      setErrorMsg('Vui lòng đăng nhập để tiến hành đặt xe.');
      return;
    }

    if (!license || license.status !== 'VERIFIED') {
      setErrorMsg(
        'Tài khoản của bạn chưa được duyệt Giấy phép lái xe (KYC). Vui lòng xác thực GPLX trước!',
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      // Sinh Idempotency Key duy nhất cho request đặt xe để ngăn duplicate booking
      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `book-${Date.now()}`;

      const res = await createBookingApi(
        {
          vehicleId,
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          expectedTotalVnd,
          pricingVersion,
          insurancePackage,
        },
        idempotencyKey,
        token,
      );

      // Tạo ý định thanh toán tiền cọc qua cổng Sandbox VietQR
      try {
        const payment = await createPaymentIntentApi(
          {
            bookingId: res.id,
            paymentType: 'DEPOSIT',
          },
          token,
        );

        setPaymentData({
          bookingId: res.id,
          transactionRef: payment.transactionRef,
          amountVnd: payment.amountVnd,
        });
        setSubmitting(false);
      } catch (payErr) {
        // Nếu lỗi tạo payment intent, chuyển tiếp vào chi tiết chuyến đi
        router.push(`/trips/${res.id}?booked=success`);
      }
    } catch (err: any) {
      // Scenario: Lỗi tạo booking - hiển thị lỗi rõ ràng, không giả định đã đặt thành công
      setErrorMsg(
        err?.message ||
          'Không thể tạo đơn đặt xe do xung đột lịch hoặc lỗi hệ thống. Vui lòng thử lại!',
      );
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="site-container py-8 max-w-4xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-slate-200 rounded w-1/4"></div>
          <div className="h-4 bg-slate-200 rounded w-1/2"></div>
          <div className="h-64 bg-slate-100 rounded-2xl"></div>
        </div>
      </main>
    );
  }

  if (!vehicleId || !vehicle) {
    return (
      <main className="site-container py-12 text-center max-w-xl mx-auto">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <span className="text-4xl">🚗</span>
          <h1 className="text-xl font-bold text-slate-900 mt-3">
            Thông tin chuyến đi không hợp lệ
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            Vui lòng chọn xe và tính toán thời gian thuê từ trang chi tiết xe trước khi thanh toán.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            ← Tìm kiếm xe ngay
          </Link>
        </div>
      </main>
    );
  }

  const isKycVerified = license && license.status === 'VERIFIED';

  return (
    <main className="site-container py-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href={`/vehicles/${vehicleId}`} className="text-xs text-blue-600 hover:underline">
          ← Quay lại trang chi tiết xe
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">Xác nhận đặt xe & Thanh toán</h1>
        <p className="text-sm text-slate-500">
          Kiểm tra thông tin chi tiết lịch trình thuê và phương thức thanh toán.
        </p>
      </div>

      {/* Cảnh báo KYC nếu chưa được xác thực */}
      {!isKycVerified && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 flex items-start justify-between">
          <div>
            <h2 className="font-semibold text-sm">Cần xác thực Giấy phép lái xe (KYC)</h2>
            <p className="text-xs text-amber-700 mt-1">
              Bạn cần có bằng lái xe được hệ thống phê duyệt hợp lệ trước khi hoàn tất đặt xe.
            </p>
          </div>
          <Link
            href={`/kyc?returnTo=${encodeURIComponent(
              `/checkout?vehicleId=${vehicleId}&startAt=${startAt}&endAt=${endAt}&insurancePackage=${insurancePackage}&expectedTotalVnd=${expectedTotalVnd}&pricingVersion=${pricingVersion}`,
            )}`}
            className="shrink-0 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            Xác minh ngay →
          </Link>
        </div>
      )}

      {errorMsg && (
        <div
          id="checkout-error-alert"
          role="alert"
          className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 flex items-start gap-3"
        >
          <span className="text-lg">⚠️</span>
          <div>
            <h2 className="font-bold text-sm">Đặt xe không thành công</h2>
            <p className="text-xs text-rose-700 mt-1">{errorMsg}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Cột trái: Thông tin xe & Lịch trình */}
        <div className="md:col-span-2 space-y-6">
          {/* Card xe */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">Thông tin phương tiện</h2>
            <div className="flex items-center gap-4">
              <div className="h-16 w-24 rounded-xl bg-slate-100 flex items-center justify-center text-3xl shrink-0">
                🚗
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {vehicle.brand} {vehicle.model} ({vehicle.year})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Số chỗ: {vehicle.seats} • Hộp số:{' '}
                  {vehicle.transmission === 'AUTO' ? 'Tự động' : 'Số sàn'}
                </p>
                <p className="text-xs text-slate-600 mt-1 font-medium">
                  📍 Khu vực: {vehicle.city}
                </p>
              </div>
            </div>
          </div>

          {/* Card lịch trình */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">Thời gian thuê xe</h2>
            <div className="grid grid-cols-2 gap-4 border border-slate-100 rounded-xl p-3.5 bg-slate-50">
              <div>
                <span className="block text-[11px] font-semibold uppercase text-slate-500">
                  Nhận xe
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {startAt ? new Date(startAt).toLocaleString('vi-VN') : '---'}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold uppercase text-slate-500">
                  Trả xe
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {endAt ? new Date(endAt).toLocaleString('vi-VN') : '---'}
                </span>
              </div>
            </div>
          </div>

          {/* Sandbox Payment Simulator Notice */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">💳</span>
              <h2 className="text-base font-bold text-blue-900">
                Thanh toán mô phỏng (Payment Sandbox)
              </h2>
            </div>
            <p className="text-xs text-blue-800 leading-relaxed">
              Hệ thống sử dụng cổng thanh toán Sandbox phục vụ đồ án kiểm thử. Không thực hiện trừ
              tiền thật từ tài khoản ngân hàng của bạn. Khoản tiền cọc sẽ được hoàn lại tự động sau
              khi kết thúc chuyến đi và hoàn tất kiểm tra xe.
            </p>
          </div>

          {/* Ghi chú cho chủ xe */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <label className="block text-sm font-bold text-slate-900 mb-2">
              Ghi chú gửi chủ xe (Tùy chọn)
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Tôi có mang theo hành lý nhỏ, dự kiến đến điểm nhận xe đúng giờ..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Cột phải: Báo giá & Nút đặt xe */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">Chi tiết thanh toán</h2>

            <div className="space-y-3 text-sm text-slate-600 pb-4 border-b border-slate-100">
              <div className="flex justify-between">
                <span>Gói bảo hiểm:</span>
                <span className="font-semibold text-slate-800">{insurancePackage}</span>
              </div>
              <div className="flex justify-between">
                <span>Hình thức:</span>
                <span className="text-xs font-semibold bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                  Mô phỏng Sandbox
                </span>
              </div>
            </div>

            <div className="py-4 border-b border-slate-100">
              <div className="flex justify-between items-baseline">
                <span className="text-sm font-semibold text-slate-900">
                  Tổng thanh toán dự kiến:
                </span>
                <span className="text-xl font-bold text-blue-600">
                  {expectedTotalVnd.toLocaleString('vi-VN')} đ
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Đã bao gồm tiền thuê xe, phí bảo hiểm và tiền đặt cọc hoàn lại.
              </p>
            </div>

            <div className="pt-4">
              <label className="flex items-start gap-2 cursor-pointer text-xs text-slate-600 mb-4">
                <input
                  id="checkout-agree-terms"
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Tôi đồng ý với Quy chế hoạt động & Chính sách bảo hiểm của CarSharing.</span>
              </label>

              <button
                id="checkout-submit-btn"
                type="button"
                onClick={handleBookingSubmit}
                disabled={submitting || !isKycVerified || !agreeTerms}
                className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-700 transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed"
              >
                {submitting ? 'Đang xử lý đặt xe...' : 'Xác nhận đặt xe ngay'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {paymentData && (
        <PaymentQrModal
          isOpen={Boolean(paymentData)}
          onClose={() => {
            const bId = paymentData.bookingId;
            setPaymentData(null);
            router.push(`/trips/${bId}`);
          }}
          bookingId={paymentData.bookingId}
          transactionRef={paymentData.transactionRef}
          amountVnd={paymentData.amountVnd}
          vehicleName={`${vehicle.brand} ${vehicle.model}`}
          onPaymentSuccess={() => {
            const bId = paymentData.bookingId;
            setPaymentData(null);
            router.push(`/trips/${bId}?booked=success`);
          }}
        />
      )}
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main className="site-container py-8 max-w-4xl mx-auto">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-slate-200 rounded w-1/4"></div>
            <div className="h-64 bg-slate-100 rounded-2xl"></div>
          </div>
        </main>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
