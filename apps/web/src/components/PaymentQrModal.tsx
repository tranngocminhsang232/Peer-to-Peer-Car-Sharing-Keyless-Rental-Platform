'use client';

import { useState, useEffect, useRef } from 'react';
import { fetchPublicPaymentStatusApi } from '../lib/api';
import QRCode from 'qrcode';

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
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Host URL for mobile verification QR
  const [verifyUrl, setVerifyUrl] = useState('');
  const [localQrDataUrl, setLocalQrDataUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      const url = `${origin}/pay/verify?ref=${encodeURIComponent(transactionRef)}&amount=${amountVnd}&vehicle=${encodeURIComponent(
        vehicleName,
      )}`;
      setVerifyUrl(url);
      QRCode.toDataURL(url, {
        width: 240,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      })
        .then((dataUrl) => setLocalQrDataUrl(dataUrl))
        .catch(() => {});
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

  const qrImageUrl =
    localQrDataUrl ||
    (verifyUrl
      ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(verifyUrl)}&margin=4`
      : '');

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {status === 'SUCCESS' ? (
          <div className="p-8 text-center animate-in zoom-in-95 duration-300">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-3">
              <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={3}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-slate-900">Thanh toán cọc thành công!</h2>
            <p className="mt-1.5 text-xs text-slate-600">
              Hệ thống đã ghi nhận tiền thanh toán cọc. Yêu cầu đang được gửi đến Chủ xe để phê
              duyệt...
            </p>
          </div>
        ) : (
          <>
            {/* Header cố định */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 shrink-0 bg-white">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                    QR
                  </span>
                  <h2 className="text-base font-bold text-slate-900">Thanh toán qua VietQR</h2>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Quét mã để hoàn tất đặt cọc chuyến đi
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Thân cuộn độc lập */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              {/* Countdown Banner */}
              <div className="flex items-center justify-between rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-900">
                <span className="font-medium text-[11px]">Thời gian giữ đơn thanh toán:</span>
                <span className="font-mono font-bold text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded text-xs">
                  ⏳ {timeFormatted}
                </span>
              </div>

              {/* QR Code and Instructions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <div className="relative rounded-lg border border-slate-300 bg-white p-1.5 shadow-xs">
                    {qrImageUrl ? (
                      <img
                        src={qrImageUrl}
                        alt="VietQR CarShare"
                        width={145}
                        height={145}
                        className="rounded"
                      />
                    ) : (
                      <div className="h-[145px] w-[145px] animate-pulse bg-slate-200 rounded" />
                    )}
                  </div>
                  <p className="mt-1.5 text-[10px] font-semibold text-slate-700">
                    📱 Quét bằng Camera / Zalo
                  </p>
                </div>

                {/* Bank Details */}
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2">
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                      Số tiền thanh toán
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-sm font-extrabold text-blue-600">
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

                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2">
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                      Số tài khoản (MB Bank)
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="font-mono font-bold text-slate-900 text-xs">
                        0901 234 567
                      </span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard('0901234567', 'stk')}
                        className="text-[10px] font-semibold text-blue-600 hover:underline"
                      >
                        {copiedText === 'stk' ? '✓ Đã chép' : 'Sao chép'}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2">
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                      Nội dung chuyển khoản
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="font-mono font-bold text-amber-700 text-xs truncate max-w-[130px]">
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

                  <div className="text-[10px] text-slate-500 pt-0.5 flex items-center justify-between">
                    <span>
                      Chủ TK: <strong className="font-semibold text-slate-800">CARSHARE VN</strong>
                    </span>
                    <span className="font-mono text-[9px] text-slate-400">
                      Đơn #{bookingId.slice(0, 8)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer cố định ở đáy */}
            <div className="border-t border-slate-100 bg-slate-50/90 px-5 py-3 shrink-0 flex items-center justify-center">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                </span>
                <span className="text-[11px] font-medium text-slate-600">
                  Đang chờ nhận chuyển khoản...
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
