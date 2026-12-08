'use client';

import { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { fetchPublicPaymentStatusApi, simulatePaymentApi } from '../../../lib/api';
import { useAuth } from '../../../lib/auth-context';

function PayVerifyContent() {
  const { csrfToken } = useAuth();
  const searchParams = useSearchParams();
  const ref = searchParams.get('ref') || '';
  const amountStr = searchParams.get('amount') || '0';
  const vehicle = searchParams.get('vehicle') || 'Xe tự lái CarShare';
  const amount = Number(amountStr);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (!ref) {
      setLoading(false);
      return;
    }

    fetchPublicPaymentStatusApi(ref)
      .then((payment) => {
        if (payment && payment.status === 'SUCCESS') {
          setIsSuccess(true);
        } else {
          // Tự động kích hoạt xác nhận thanh toán sau 2s khi người dùng quét mã di động
          setCountdown(2);
        }
      })
      .catch(() => {
        setCountdown(2);
      })
      .finally(() => setLoading(false));
  }, [ref]);

  const handleConfirmPayment = async () => {
    if (!ref) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await simulatePaymentApi({ transactionRef: ref, status: 'SUCCESS' }, csrfToken);
      setIsSuccess(true);
      setCountdown(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể xác thực giao dịch. Vui lòng thử lại!');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (countdown === null || isSuccess) return undefined;
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    }
    if (countdown === 0) {
      handleConfirmPayment();
    }
    return undefined;
  }, [countdown, isSuccess]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <p className="text-sm text-slate-500 animate-pulse">Đang tải thông tin giao dịch...</p>
      </main>
    );
  }

  if (!ref) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 text-center shadow-lg border border-slate-200">
          <span className="text-4xl">⚠️</span>
          <h1 className="text-lg font-bold text-slate-900 mt-2">Mã giao dịch không hợp lệ</h1>
          <p className="text-xs text-slate-500 mt-1">
            Không tìm thấy thông tin phiên thanh toán. Vui lòng quét lại mã QR trên màn hình đặt xe.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            Về trang chủ
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50/60 to-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-xl border border-slate-100">
        {/* Brand header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
              CS
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">CarShare VietQR</h1>
              <p className="text-[11px] text-slate-500">Cổng xác thực chuyển khoản di động</p>
            </div>
          </div>
          <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[11px] font-bold text-blue-700">
            Sandbox 24/7
          </span>
        </div>

        {isSuccess ? (
          <div className="py-8 text-center animate-in zoom-in-95 duration-300">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-4 shadow-sm">
              <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={3}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Đã xác nhận thanh toán cọc!</h2>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">
              Giao dịch <strong>{ref}</strong> đã ghi nhận thành công. Yêu cầu đặt xe đang được
              chuyển đến Chủ xe để phê duyệt. Màn hình máy tính sẽ tự động chuyển hướng.
            </p>

            <div className="mt-6 rounded-2xl bg-slate-50 border border-slate-100 p-4 text-xs text-left space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Phương tiện:</span>
                <span className="font-semibold text-slate-800">{vehicle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số tiền:</span>
                <span className="font-bold text-emerald-600">
                  {amount.toLocaleString('vi-VN')} ₫
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Trạng thái:</span>
                <span className="font-bold text-emerald-600">✓ Thành công (SUCCESS)</span>
              </div>
            </div>

            <div className="mt-6">
              <Link
                href="/trips"
                className="inline-block w-full rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white shadow-md hover:bg-slate-800 text-center"
              >
                Xem danh sách chuyến đi của tôi →
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Countdown auto-confirm alert */}
            {countdown !== null && countdown > 0 && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-center justify-between animate-pulse">
                <span className="font-medium flex items-center gap-1.5">
                  ⚡ Đã nhận diện quét mã! Tự động xác thực sau:
                </span>
                <span className="font-mono font-bold bg-amber-200/80 px-2 py-0.5 rounded-lg text-sm">
                  {countdown}s
                </span>
              </div>
            )}

            {/* Amount card */}
            <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white shadow-md">
              <span className="text-xs font-medium text-blue-100 block">Số tiền thanh toán</span>
              <span className="text-3xl font-extrabold tracking-tight mt-1 block">
                {amount.toLocaleString('vi-VN')} ₫
              </span>
              <div className="mt-3 pt-3 border-t border-white/20 flex items-center justify-between text-xs text-blue-100">
                <span>{vehicle}</span>
                <span className="font-mono text-[11px] bg-white/20 px-2 py-0.5 rounded-md">
                  {ref}
                </span>
              </div>
            </div>

            {/* Instruction */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Ngân hàng thụ hưởng:</span>
                <span className="font-semibold text-slate-800">MB Bank (Quân Đội)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số tài khoản:</span>
                <span className="font-mono font-bold text-slate-900">0901 234 567</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Chủ tài khoản:</span>
                <span className="font-semibold text-slate-800">CONG TY CARSHARE VIET NAM</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nội dung chuyển:</span>
                <span className="font-mono font-bold text-amber-700">CS {ref}</span>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium">
                ⚠️ {errorMsg}
              </div>
            )}

            <p className="text-[11px] text-slate-500 text-center leading-relaxed">
              Bạn đang ở môi trường kiểm thử đồ án. Sau khi hoàn tất chuyển khoản (hoặc chuyển khoản
              mô phỏng), bấm nút bên dưới để xác thực ngay.
            </p>

            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmPayment}
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3.5 text-sm font-bold text-white shadow-lg hover:from-emerald-700 hover:to-teal-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                'Đang xác nhận...'
              ) : (
                <>
                  <span>✓</span>
                  <span>Xác nhận đã chuyển khoản thành công</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

export default function PayVerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <p className="text-sm text-slate-500">Đang tải cổng xác thực...</p>
        </div>
      }
    >
      <PayVerifyContent />
    </Suspense>
  );
}
