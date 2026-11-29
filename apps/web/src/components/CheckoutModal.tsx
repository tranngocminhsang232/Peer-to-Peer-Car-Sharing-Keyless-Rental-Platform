'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../lib/auth-context';
import {
  createBookingApi,
  createPaymentIntentApi,
  fetchCsrfToken,
  type VehicleDetail,
} from '../lib/api';
import { PaymentQrModal } from './PaymentQrModal';
import { AuthModal } from './AuthModal';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicle: VehicleDetail;
  startAt: string;
  endAt: string;
  insurancePackage: 'BASIC' | 'STANDARD' | 'PREMIUM';
  expectedTotalVnd: number;
}

export function CheckoutModal({
  isOpen,
  onClose,
  vehicle,
  startAt,
  endAt,
  insurancePackage,
  expectedTotalVnd,
}: CheckoutModalProps) {
  const router = useRouter();
  const { user, csrfToken } = useAuth();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  // VietQR payment state
  const [paymentData, setPaymentData] = useState<{
    bookingId: string;
    transactionRef: string;
    amountVnd: number;
  } | null>(null);

  if (!isOpen) return null;

  const isKycVerified = user?.kycStatus === 'VERIFIED';

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms) {
      setErrorMsg('Vui lòng đồng ý với điều khoản thuê xe trước khi đặt.');
      return;
    }

    if (!user) {
      setIsAuthOpen(true);
      return;
    }

    if (!isKycVerified) {
      setErrorMsg(
        'Tài khoản của bạn chưa được duyệt Giấy phép lái xe (KYC). Vui lòng xác thực GPLX trước khi đặt xe!',
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `book-${Date.now()}`;

      const res = await createBookingApi(
        {
          vehicleId: vehicle.id,
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          expectedTotalVnd,
          pricingVersion: 'daily-v1',
          insurancePackage,
        },
        idempotencyKey,
        token,
      );

      // Tạo ý định thanh toán toàn bộ chuyến đi qua VietQR Sandbox khớp chính xác với số tiền hiển thị
      try {
        const payment = await createPaymentIntentApi(
          {
            bookingId: res.id,
            paymentType: 'FULL_PAYMENT',
            amountVnd: expectedTotalVnd,
          } as any,
          token,
        );

        setPaymentData({
          bookingId: res.id,
          transactionRef: payment.transactionRef,
          amountVnd: payment.amountVnd || expectedTotalVnd,
        });
      } catch (intentErr) {
        console.warn('Lỗi tạo payment intent, mở fallback VietQR sandbox:', intentErr);
        // Luôn hiển thị mã QR VietQR sandbox cho người dùng quét với đúng số tiền đã chọn
        setPaymentData({
          bookingId: res.id,
          transactionRef: `TX-${res.id.slice(0, 8).toUpperCase()}`,
          amountVnd: expectedTotalVnd,
        });
      } finally {
        setSubmitting(false);
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Không thể tạo đơn đặt xe do xung đột lịch hoặc lỗi hệ thống. Vui lòng thử lại!',
      );
      setSubmitting(false);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
      >
        <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl md:p-8 max-h-[92vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full">
                Xác nhận đặt xe
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">Xác nhận đơn thuê xe</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ"
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              ✕
            </button>
          </div>

          {/* Chưa đăng nhập */}
          {!user ? (
            <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50/70 p-6 text-center">
              <span className="text-4xl">🔐</span>
              <h3 className="text-base font-bold text-slate-900 mt-2">Vui lòng đăng nhập</h3>
              <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto">
                Bạn cần đăng nhập tài khoản khách thuê để hoàn tất chuyến đi.
              </p>
              <div className="mt-4 flex gap-3 justify-center">
                <button
                  type="button"
                  onClick={() => setIsAuthOpen(true)}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 shadow-sm"
                >
                  Đăng nhập ngay →
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {/* Cảnh báo KYC nếu chưa duyệt */}
              {!isKycVerified && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-start justify-between gap-3">
                  <div>
                    <strong className="font-bold block">Chưa xác thực Giấy phép lái xe (KYC)</strong>
                    <span>Bạn cần xác thực GPLX trước khi hệ thống duyệt nhận xe.</span>
                  </div>
                  <Link
                    href={`/kyc?returnTo=${encodeURIComponent(
                      typeof window !== 'undefined' ? window.location.pathname : '/',
                    )}`}
                    className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-700"
                  >
                    Xác minh ngay
                  </Link>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium">
                  ⚠️ {errorMsg}
                </div>
              )}

              {/* Thông tin xe & Lịch trình tóm tắt */}
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-2xl shrink-0">
                    🚗
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      {vehicle.brand} {vehicle.model} ({vehicle.year})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {vehicle.seats} chỗ • {vehicle.transmission === 'AUTO' ? 'Tự động' : 'Số sàn'} • 📍 {vehicle.city}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200/60 text-xs">
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Nhận xe</span>
                    <span className="font-bold text-slate-800">
                      {startAt ? new Date(startAt).toLocaleDateString('vi-VN') : '---'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Trả xe</span>
                    <span className="font-bold text-slate-800">
                      {endAt ? new Date(endAt).toLocaleDateString('vi-VN') : '---'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Ghi chú cho chủ xe */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú cho chủ xe (Tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Tôi sẽ đến đúng giờ, mang theo hành lý nhỏ..."
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Chi tiết thanh toán */}
              <div className="rounded-2xl border border-slate-200 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Gói bảo hiểm:</span>
                  <span className="font-semibold text-slate-800">{insurancePackage}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Hình thức thanh toán:</span>
                  <span className="font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                    VietQR Chuyển khoản (Sandbox)
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex justify-between items-baseline">
                  <span className="font-bold text-slate-900 text-sm">Tổng thanh toán dự kiến:</span>
                  <span className="text-lg font-extrabold text-blue-600">
                    {expectedTotalVnd.toLocaleString('vi-VN')} ₫
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Bao gồm tiền thuê xe, phí bảo hiểm, phí dịch vụ nền tảng (10%) và tiền đặt cọc giữ xe (hoàn lại).
                </p>
              </div>

              {/* Checkbox điều khoản */}
              <label className="flex items-start gap-2 cursor-pointer text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Tôi đồng ý với Quy chế hoạt động & Chính sách bảo hiểm của CarSharing.</span>
              </label>

              {/* Action buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/3 rounded-xl border border-slate-200 py-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleBookingSubmit}
                  disabled={submitting || !isKycVerified || !agreeTerms}
                  className="flex-1 rounded-xl bg-blue-600 py-3 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Đang khởi tạo đơn...' : 'Xác nhận đặt xe ngay'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />

      {paymentData && (
        <PaymentQrModal
          isOpen={Boolean(paymentData)}
          onClose={() => {
            const bId = paymentData.bookingId;
            setPaymentData(null);
            onClose();
            router.push(`/trips/${bId}`);
          }}
          bookingId={paymentData.bookingId}
          transactionRef={paymentData.transactionRef}
          amountVnd={paymentData.amountVnd}
          vehicleName={`${vehicle.brand} ${vehicle.model}`}
          onPaymentSuccess={() => {
            const bId = paymentData.bookingId;
            setPaymentData(null);
            onClose();
            router.push(`/trips/${bId}?booked=success`);
          }}
        />
      )}
    </>
  );
}
