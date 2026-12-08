'use client';

import { useDialog } from '../lib/use-dialog';
import React, { useState, useEffect } from 'react';
import type { Payment } from '../lib/api';
import { simulatePaymentApi } from '../lib/api';
import QRCode from 'qrcode';
import { useAuth } from '../lib/auth-context';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void | Promise<void>;
  payment: Payment | null;
  onPaymentSuccess: (payment: Payment) => void;
  onPaymentFailed?: (payment: Payment) => void;
}

export function PaymentModal({
  isOpen,
  onClose,
  payment,
  onPaymentSuccess,
  onPaymentFailed,
}: PaymentModalProps) {
  const { csrfToken } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [imgLoadError, setImgLoadError] = useState(false);

  useDialog(
    isOpen && !!payment,
    () => {
      if (!isProcessing) void handleClose();
    },
    'payment-modal-content',
  );

  // Generate fallback high-res local QR Code data URL using qrcode package
  useEffect(() => {
    if (!payment) return;
    setImgLoadError(false);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const payload = `${origin}/pay/verify?ref=${encodeURIComponent(payment.transactionRef)}&amount=${payment.amountVnd}`;

    QRCode.toDataURL(payload, {
      width: 280,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => setQrCodeDataUrl(url))
      .catch((err) => console.error('Lỗi tạo mã QR:', err));
  }, [payment]);

  if (!isOpen || !payment) return null;

  const formatVnd = (val: number) => {
    return `${new Intl.NumberFormat('vi-VN').format(val)} ₫`;
  };

  const copyToClipboard = (text: string, field: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const handleSimulate = async (status: 'SUCCESS' | 'FAILED') => {
    setIsProcessing(true);
    setError(null);
    try {
      const updated = await simulatePaymentApi(
        {
          transactionRef: payment.transactionRef,
          status,
        },
        csrfToken,
      );

      if (updated.status === 'SUCCESS') {
        onPaymentSuccess(updated);
      } else if (updated.status === 'FAILED' || updated.status === 'CANCELLED') {
        if (onPaymentFailed) {
          onPaymentFailed(updated);
        } else {
          setError('Giao dịch đã được ghi nhận thất bại trong môi trường Sandbox.');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Lỗi xử lý cổng thanh toán sandbox');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClose = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setError(null);
    try {
      await onClose();
    } catch (err: any) {
      setError(err.message || 'Chưa thể hủy yêu cầu. Vui lòng thử lại.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Official VietQR format
  const vietQrImageUrl = `https://img.vietqr.io/image/MB-0388888888-compact2.png?amount=${payment.amountVnd}&addInfo=${encodeURIComponent(
    payment.transactionRef,
  )}&accountName=${encodeURIComponent('CARSHARE VIETNAM')}`;

  return (
    <div
      id="payment-modal-backdrop"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 animate-fade-in"
    >
      <div
        id="payment-modal-content"
        role="dialog"
        aria-modal="true"
        aria-label="Thanh toán qua VietQR"
        tabIndex={-1}
        className="dialog-surface w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 relative max-h-[92vh] overflow-y-auto"
      >
        {/* Close Button */}
        <button
          aria-label="Đóng hộp thoại"
          id="close-payment-modal-btn"
          type="button"
          onClick={() => void handleClose()}
          disabled={isProcessing}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors cursor-pointer text-xl"
        >
          ×
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
          <div className="h-10 w-10 rounded-2xl bg-emerald-600 flex items-center justify-center text-white font-bold text-lg">
            QR
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-base">Thanh Toán VietQR</h3>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 uppercase tracking-wide">
                Napas 247
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Quét mã chuyển khoản tức thì · Tự động khớp lệnh
            </p>
          </div>
        </div>

        {/* Transaction Summary Card */}
        <div className="my-3.5 rounded-xl bg-slate-50 p-3.5 border border-slate-100 text-sm space-y-1.5">
          <div className="flex justify-between items-center text-slate-500 text-xs">
            <span>Mã giao dịch</span>
            <div className="flex items-center gap-1.5">
              <span id="payment-txn-ref" className="font-mono font-bold text-slate-800">
                {payment.transactionRef}
              </span>
              <button
                type="button"
                onClick={() => copyToClipboard(payment.transactionRef, 'txn')}
                title="Sao chép mã giao dịch"
                className="text-[11px] text-blue-600 hover:underline font-medium"
              >
                {copiedField === 'txn' ? '✓ Đã chép' : 'Chép'}
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center text-slate-500 text-xs">
            <span>Khoản thanh toán</span>
            <span className="font-semibold text-slate-700">
              {payment.paymentType === 'DEPOSIT'
                ? 'Tiền cọc giữ xe (Escrow)'
                : payment.paymentType === 'FULL_PAYMENT'
                  ? 'Trọn gói chuyến đi (Cước xe + Ký quỹ cọc)'
                  : 'Tiền thuê xe'}
            </span>
          </div>

          <div className="flex justify-between items-baseline pt-2 border-t border-slate-200">
            <span className="font-semibold text-slate-900 text-xs">Số tiền thanh toán</span>
            <span id="payment-amount-display" className="text-xl font-bold text-emerald-600">
              {formatVnd(payment.amountVnd)}
            </span>
          </div>
        </div>

        {/* Real QR Display Box */}
        <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/30 p-3 text-center my-3">
          <div className="mx-auto max-w-[280px] rounded-xl bg-white border border-slate-200 p-2 shadow-xs flex flex-col items-center justify-center">
            {!imgLoadError ? (
              <img
                src={vietQrImageUrl}
                alt="Mã QR VietQR chuyển khoản thanh toán"
                onError={() => setImgLoadError(true)}
                className="w-full h-auto max-h-[300px] object-contain rounded-lg"
              />
            ) : qrCodeDataUrl ? (
              <div className="flex flex-col items-center p-2">
                <img
                  src={qrCodeDataUrl}
                  alt="Mã QR thanh toán CarShare"
                  className="w-48 h-48 rounded-lg object-contain"
                />
                <div className="mt-2 text-xs text-slate-600 space-y-0.5">
                  <p className="font-bold text-slate-800">Ngân hàng MBBank: 0388888888</p>
                  <p>Chủ TK: CARSHARE VIETNAM</p>
                  <p className="font-mono text-emerald-700 font-bold">
                    Nội dung: {payment.transactionRef}
                  </p>
                </div>
              </div>
            ) : (
              <div className="h-48 w-48 flex items-center justify-center text-slate-400 text-xs">
                Đang tạo mã QR...
              </div>
            )}
          </div>

          <div className="mt-2 flex items-center justify-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-xs font-bold text-slate-800">Mã QR VietQR chuẩn Napas 247</p>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Mở app ngân hàng bất kỳ (Vietcombank, MB, Techcombank, MoMo...) để quét mã
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            id="payment-modal-error"
            className="mb-3 rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700 font-medium"
          >
            {error}
          </div>
        )}

        {/* Simulation Action Buttons for Testing */}
        <div className="space-y-2 mt-4">
          <button
            id="simulate-payment-success-btn"
            type="button"
            disabled={isProcessing}
            onClick={() => handleSimulate('SUCCESS')}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3 text-sm font-bold text-white transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
          >
            {isProcessing ? (
              <span>Đang xác thực giao dịch...</span>
            ) : (
              <>
                <span>✓</span>
                <span>Xác nhận thanh toán (Giả lập SUCCESS)</span>
              </>
            )}
          </button>

          <button
            id="simulate-payment-failed-btn"
            type="button"
            disabled={isProcessing}
            onClick={() => handleSimulate('FAILED')}
            className="w-full rounded-lg bg-slate-100 hover:bg-slate-200 py-2 text-xs font-semibold text-slate-600 transition-colors cursor-pointer disabled:opacity-50"
          >
            Giả lập hủy / giao dịch thất bại
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] text-slate-400">
          Môi trường kiểm thử Sandbox. Sau khi chuyển khoản hoặc nhấn Xác nhận, đơn sẽ được cập nhật
          tự động.
        </p>
      </div>
    </div>
  );
}
