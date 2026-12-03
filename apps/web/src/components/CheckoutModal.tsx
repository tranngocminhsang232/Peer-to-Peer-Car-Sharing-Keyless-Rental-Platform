'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../lib/auth-context';
import {
  createBookingApi,
  createPaymentIntentApi,
  cancelBookingApi,
  fetchCsrfToken,
  type Payment,
  type VehicleDetail,
} from '../lib/api';
import { PaymentModal } from './PaymentModal';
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
  const [paymentData, setPaymentData] = useState<Payment | null>(null);
  const [pendingBookingId, setPendingBookingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const isKycVerified = user?.kycStatus === 'VERIFIED';

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.id === vehicle.owner.id) {
      setErrorMsg('Bạn không thể thuê xe của chính mình.');
      return;
    }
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

      const res = pendingBookingId
        ? { id: pendingBookingId }
        : await createBookingApi(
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
      setPendingBookingId(res.id);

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

        setPaymentData(payment);
      } catch (intentErr: unknown) {
        setErrorMsg(
          intentErr instanceof Error
            ? intentErr.message
            : 'Không thể mở thanh toán. Vui lòng thử lại.',
        );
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
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs animate-in fade-in duration-200"
      >
        <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
          {/* Header cố định */}
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 shrink-0 bg-white">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                Xác nhận đặt xe
              </span>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">Xác nhận đơn thuê xe</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Chưa đăng nhập */}
          {!user ? (
            <div className="p-6 text-center">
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
            <>
              {/* Thân modal có thể cuộn độc lập nếu màn hình nhỏ */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
                {/* Cảnh báo KYC nếu chưa duyệt */}
                {!isKycVerified && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start justify-between gap-3">
                    <div>
                      <strong className="font-bold block text-xs">Chưa xác thực GPLX (KYC)</strong>
                      <span className="text-[11px]">
                        Bạn cần xác thực GPLX trước khi hệ thống duyệt nhận xe.
                      </span>
                    </div>
                    <Link
                      href={`/kyc?returnTo=${encodeURIComponent(
                        typeof window !== 'undefined' ? window.location.pathname : '/',
                      )}`}
                      className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                    >
                      Xác minh
                    </Link>
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium">
                    ⚠️ {errorMsg}
                  </div>
                )}

                {/* Thông tin xe & Lịch trình tóm tắt */}
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-12 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-xl shrink-0">
                      🚗
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-900 text-xs truncate">
                        {vehicle.brand} {vehicle.model} ({vehicle.year})
                      </h3>
                      <p className="text-[10px] text-slate-500 truncate">
                        {vehicle.seats} chỗ •{' '}
                        {vehicle.transmission === 'AUTO' ? 'Tự động' : 'Số sàn'} • 📍 {vehicle.city}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60 text-[11px]">
                    <div>
                      <span className="block text-[9px] uppercase font-bold text-slate-400">
                        Nhận xe
                      </span>
                      <span className="font-semibold text-slate-800">
                        {startAt ? new Date(startAt).toLocaleDateString('vi-VN') : '---'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase font-bold text-slate-400">
                        Trả xe
                      </span>
                      <span className="font-semibold text-slate-800">
                        {endAt ? new Date(endAt).toLocaleDateString('vi-VN') : '---'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Ghi chú cho chủ xe */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Ghi chú cho chủ xe (Tùy chọn)
                  </label>
                  <textarea
                    rows={1}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Tôi sẽ đến đúng giờ, mang theo hành lý nhỏ..."
                    className="w-full rounded-lg border border-slate-300 p-2 text-xs focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {/* Chi tiết thanh toán */}
                <div className="rounded-xl border border-slate-200 p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Gói bảo hiểm:</span>
                    <span className="font-semibold text-slate-800">{insurancePackage}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Hình thức thanh toán:</span>
                    <span className="font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded text-[11px]">
                      VietQR Chuyển khoản (Sandbox)
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex justify-between items-baseline">
                    <span className="font-bold text-slate-900 text-xs">
                      Tổng thanh toán dự kiến:
                    </span>
                    <span className="text-base font-extrabold text-blue-600">
                      {expectedTotalVnd.toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Bao gồm tiền thuê xe, phí bảo hiểm, phí dịch vụ nền tảng (10%) và tiền đặt cọc
                    giữ xe (hoàn lại).
                  </p>
                </div>

                {/* Checkbox điều khoản */}
                <label className="flex items-start gap-2 cursor-pointer text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    Tôi đồng ý với Quy chế hoạt động & Chính sách bảo hiểm của CarSharing.
                  </span>
                </label>
              </div>

              {/* Footer cố định ở đáy, không bao giờ bị tràn/cắt mất nút */}
              <div className="border-t border-slate-100 bg-slate-50/90 px-5 py-3 shrink-0 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/3 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 hover:bg-white bg-white shadow-xs transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleBookingSubmit}
                  disabled={submitting || !isKycVerified || !agreeTerms}
                  className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Đang khởi tạo đơn...' : 'Xác nhận đặt xe ngay'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />

      {paymentData && (
        <PaymentModal
          isOpen={Boolean(paymentData)}
          onClose={async () => {
            const token = csrfToken || (await fetchCsrfToken());
            await cancelBookingApi(paymentData.bookingId, 'Khách thuê đóng cổng thanh toán', token);
            setPaymentData(null);
            setPendingBookingId(null);
            setErrorMsg('Đã hủy yêu cầu đặt xe và đóng cổng thanh toán.');
          }}
          payment={paymentData}
          onPaymentFailed={() => {
            setPaymentData(null);
            setPendingBookingId(null);
            setErrorMsg('Thanh toán thất bại. Yêu cầu đặt xe đã được hủy.');
          }}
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
