'use client';

import { useState, useEffect, useRef } from 'react';
import { fetchPublicPaymentStatusApi, simulatePaymentApi } from '../lib/api';

interface PaymentQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string;
  transactionRef: string;
  amountVnd: number;
  vehicleName: string;
  onPaymentSuccess: () => void;
}

export function PaymentQrModal({
  isOpen,
  onClose,
  bookingId,
  transactionRef,
  amountVnd,
  vehicleName,
  onPaymentSuccess,
}: PaymentQrModalProps) {
  const [status, setStatus] = useState<'PENDING' | 'SUCCESS' | 'FAILED'>('PENDING');
  const [secondsLeft, setSecondsLeft] = useState(600); // 10 minutes
  const [simulating, setSimulating] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Host URL for mobile verification QR
  const [verifyUrl, setVerifyUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      setVerifyUrl(
        `${origin}/pay/verify?ref=${encodeURIComponent(transactionRef)}&amount=${amountVnd}&vehicle=${encodeURIComponent(
          vehicleName,
        )}`,
      );
    }
  }, [transactionRef, amountVnd, vehicleName]);

  // Countdown timer
  useEffect(() => {
    if (!isOpen || status === 'SUCCESS') return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, status]);

  // Real-time polling for payment status
  useEffect(() => {
    if (!isOpen || status === 'SUCCESS') return;

    const checkStatus = async () => {
      try {
        const payment = await fetchPublicPaymentStatusApi(transactionRef);
        if (payment.status === 'SUCCESS') {
          setStatus('SUCCESS');
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
          setTimeout(() => {
            onPaymentSuccess();
          }, 1500);
        }
      } catch {
        // keep polling
      }
    };

    pollTimerRef.current = setInterval(checkStatus, 2000);
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [isOpen, transactionRef, status, onPaymentSuccess]);

  const handleSimulatePayment = async () => {
    setSimulating(true);
    try {
      await simulatePaymentApi({ transactionRef, status: 'SUCCESS' });
      setStatus('SUCCESS');
      setTimeout(() => {
        onPaymentSuccess();
      }, 1500);
    } catch (err: any) {
      alert(err?.message || 'Giả lập thanh toán thất bại');
    } finally {
      setSimulating(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedText(label);
      setTimeout(() => setCopiedText(null), 2000);
    }
  };

  if (!isOpen) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeFormatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  const qrImageUrl = verifyUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(verifyUrl)}&margin=4`
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl md:p-8 max-h-[92vh] overflow-y-auto">
        {status === 'SUCCESS' ? (
          <div className="py-8 text-center animate-in zoom-in-95 duration-300">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-4">
              <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Thanh toán cọc thành công!</h2>
            <p className="mt-2 text-sm text-slate-600">
              Hệ thống đã ghi nhận tiền thanh toán cọc. Yêu cầu đang được gửi đến Chủ xe để phê duyệt...
            </p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                    QR
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">Thanh toán qua VietQR</h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Quét mã để hoàn tất thanh toán chuyến đi
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng modal"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {/* Countdown Banner */}
            <div className="mt-4 flex items-center justify-between rounded-xl bg-blue-50 px-4 py-2.5 text-xs text-blue-900">
              <span className="font-medium">Thời gian giữ đơn thanh toán:</span>
              <span className="font-mono font-bold text-blue-700 bg-blue-100/80 px-2.5 py-0.5 rounded-lg text-sm">
                ⏳ {timeFormatted}
              </span>
            </div>

            {/* QR Code and Instructions */}
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <div className="relative rounded-xl border border-slate-300 bg-white p-2 shadow-xs">
                  {qrImageUrl ? (
                    <img
                      src={qrImageUrl}
                      alt="VietQR CarShare"
                      width={180}
                      height={180}
                      className="rounded-lg"
                    />
                  ) : (
                    <div className="h-[180px] w-[180px] animate-pulse bg-slate-200 rounded-lg" />
                  )}
                </div>
                <p className="mt-2.5 text-[11px] font-semibold text-slate-700">
                  📱 Quét bằng Camera điện thoại / Zalo
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Tự động chuyển đến cổng xác nhận di động
                </p>
              </div>

              {/* Bank Details */}
              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Số tiền thanh toán</span>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-base font-extrabold text-blue-600">
                      {amountVnd.toLocaleString('vi-VN')} ₫
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(amountVnd.toString(), 'amount')}
                      className="text-[10px] font-semibold text-blue-600 hover:underline"
                    >
                      {copiedText === 'amount' ? '✓ Đã chép' : 'Sao chép'}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Số tài khoản (MB Bank)</span>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="font-mono font-bold text-slate-900">0901 234 567</span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard('0901234567', 'stk')}
                      className="text-[10px] font-semibold text-blue-600 hover:underline"
                    >
                      {copiedText === 'stk' ? '✓ Đã chép' : 'Sao chép'}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Nội dung chuyển khoản</span>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="font-mono font-bold text-amber-700 truncate max-w-[150px]">
                      CS {transactionRef}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(`CS ${transactionRef}`, 'memo')}
                      className="text-[10px] font-semibold text-blue-600 hover:underline"
                    >
                      {copiedText === 'memo' ? '✓ Đã chép' : 'Sao chép'}
                    </button>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 pt-1 flex items-center justify-between">
                  <span>Chủ TK: <strong className="font-semibold text-slate-800">CARSHARE VN</strong></span>
                  <span className="font-mono text-[10px] text-slate-400">Đơn: #{bookingId.slice(0, 8)}</span>
                </div>
              </div>
            </div>

            {/* Dev Sandbox Quick Simulate */}
            <div className="mt-6 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Để sau
                </button>
                <button
                  type="button"
                  disabled={simulating}
                  onClick={handleSimulatePayment}
                  className="flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {simulating ? 'Đang xác nhận...' : '⚡ Xác nhận thanh toán ngay (Dev Sandbox)'}
                </button>
              </div>
              <p className="mt-2 text-center text-[10px] text-slate-400">
                Chế độ Sandbox: Bạn có thể dùng điện thoại quét mã QR hoặc bấm nút trên để xác nhận lập tức.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
