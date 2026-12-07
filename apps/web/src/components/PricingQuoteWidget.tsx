'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchPricingPreviewApi, type Quote, type VehicleDetail } from '../lib/api';
import { CheckoutModal } from './CheckoutModal';
import { DateSegmentInput } from './DateSegmentInput';
import { useAuth } from '../lib/auth-context';

interface PricingQuoteWidgetProps {
  vehicleId: string;
  pricePerDayVnd: number;
  keylessSupported: boolean;
  vehicle?: VehicleDetail | null;
}

export function PricingQuoteWidget({
  vehicleId,
  pricePerDayVnd,
  keylessSupported,
  vehicle,
}: PricingQuoteWidgetProps) {
  const router = useRouter();
  const { user } = useAuth();
  const isOwnVehicle = Boolean(user && user.id === vehicle?.owner.id);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextTwoDays = new Date();
  nextTwoDays.setDate(nextTwoDays.getDate() + 3);

  const formatDate = (d: Date) => d.toISOString().split('T')[0] ?? '';

  const [startAt, setStartAt] = useState(formatDate(tomorrow));
  const [endAt, setEndAt] = useState(formatDate(nextTwoDays));
  const [insurance, setInsurance] = useState<'BASIC' | 'STANDARD' | 'PREMIUM'>('BASIC');

  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sMillis = startAt ? new Date(startAt).getTime() : 0;
  const eMillis = endAt ? new Date(endAt).getTime() : 0;
  const diffDays = Math.max(1, Math.ceil((eMillis - sMillis) / (1000 * 60 * 60 * 24)));

  const calculateQuote = async (
    startDate: string,
    endDate: string,
    ins: 'BASIC' | 'STANDARD' | 'PREMIUM',
  ) => {
    if (!startDate || !endDate) return;

    const sDate = new Date(startDate);
    const eDate = new Date(endDate);
    if (eDate <= sDate) {
      setErrorMsg('Ngày trả xe phải sau ngày nhận xe ít nhất 1 ngày!');
      setQuote(null);
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const result = await fetchPricingPreviewApi(
        vehicleId,
        sDate.toISOString(),
        eDate.toISOString(),
        ins,
      );
      setQuote(result);
      setErrorMsg(null);
    } catch (err: any) {
      setQuote(null);
      setErrorMsg(
        err?.message || 'Không thể cập nhật báo giá cho khung thời gian này. Vui lòng thử lại!',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (startAt && endAt) {
      calculateQuote(startAt, endAt, insurance);
    }
  }, [startAt, endAt, insurance]);

  const handleProceedBooking = () => {
    if (isOwnVehicle) return;
    if (!startAt || !endAt) return;
    if (vehicle) {
      setIsCheckoutOpen(true);
    } else {
      const params = new URLSearchParams({
        vehicleId,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        insurance,
      });
      router.push(`/checkout?${params.toString()}`);
    }
  };

  const fallbackDaily = pricePerDayVnd * diffDays;
  const fallbackIns =
    insurance === 'PREMIUM' ? 200000 * diffDays : insurance === 'STANDARD' ? 100000 * diffDays : 0;
  const fallbackServiceFee = Math.round(fallbackDaily * 0.1);
  const fallbackDeposit =
    pricePerDayVnd > 2000000 ? 15000000 : pricePerDayVnd > 1000000 ? 10000000 : 5000000;
  const fallbackTotal = fallbackDaily + fallbackIns + fallbackServiceFee + fallbackDeposit;

  return (
    <div
      className="booking-quote-card rounded-2xl border border-slate-200 bg-white p-6 shadow-md"
      data-testid="rental-quote-widget"
    >
      <div className="mb-4 flex items-baseline justify-between border-b border-slate-100 pb-4">
        <div>
          <span className="text-2xl font-bold text-slate-900">
            {new Intl.NumberFormat('vi-VN').format(pricePerDayVnd)} ₫
          </span>
          <span className="text-sm text-slate-500"> / ngày</span>
        </div>
        {keylessSupported && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
            ⚡ Khóa ảo Keyless
          </span>
        )}
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="start-date-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Ngày nhận xe
            </label>
            <DateSegmentInput
              id="start-date-input"
              value={startAt}
              min={formatDate(new Date())}
              onChange={setStartAt}
              calendarAriaLabel="Mở lịch chọn ngày nhận xe"
              className="relative flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20"
            />
          </div>
          <div>
            <label
              htmlFor="end-date-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Ngày trả xe
            </label>
            <DateSegmentInput
              id="end-date-input"
              value={endAt}
              min={startAt}
              onChange={setEndAt}
              calendarAriaLabel="Mở lịch chọn ngày trả xe"
              className="relative flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="insurance-select"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Gói bảo hiểm chuyến đi
          </label>
          <select
            id="insurance-select"
            value={insurance}
            onChange={(e) => setInsurance(e.target.value as any)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="BASIC">Bảo hiểm cơ bản (Đã bao gồm)</option>
            <option value="STANDARD">Bảo hiểm tiêu chuẩn (+100.000 ₫/ngày)</option>
            <option value="PREMIUM">Bảo hiểm toàn diện (+200.000 ₫/ngày)</option>
          </select>
        </div>

        {errorMsg && (
          <div
            className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200"
            role="alert"
          >
            <p className="font-semibold">⚠️ Không thể tính giá:</p>
            <p>{errorMsg}</p>
          </div>
        )}

        {!errorMsg && (
          <div className="border-t border-slate-100 pt-3 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Đơn giá ({diffDays} ngày)</span>
              <span>
                {new Intl.NumberFormat('vi-VN').format(
                  quote ? quote.breakdown.baseRentVnd : fallbackDaily,
                )}{' '}
                ₫
              </span>
            </div>
            {insurance !== 'BASIC' && (
              <div className="flex justify-between text-slate-600">
                <span>Phí bảo hiểm ({insurance})</span>
                <span>
                  {new Intl.NumberFormat('vi-VN').format(
                    quote ? quote.breakdown.insuranceFeeVnd : fallbackIns,
                  )}{' '}
                  ₫
                </span>
              </div>
            )}
            {quote && quote.breakdown.peakSurchargeVnd > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Phụ phí ngày cuối tuần</span>
                <span>
                  +{new Intl.NumberFormat('vi-VN').format(quote.breakdown.peakSurchargeVnd)} ₫
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Phí dịch vụ nền tảng (10%)</span>
              <span>
                {new Intl.NumberFormat('vi-VN').format(
                  quote ? quote.serviceFeeVnd : fallbackServiceFee,
                )}{' '}
                ₫
              </span>
            </div>
            <div className="flex justify-between text-slate-500 text-xs">
              <span>Tiền đặt cọc xe (hoàn lại sau khi trả xe)</span>
              <span>
                {new Intl.NumberFormat('vi-VN').format(quote ? quote.depositVnd : fallbackDeposit)}{' '}
                ₫
              </span>
            </div>
            <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-slate-900 text-base">
              <span>Tổng tiền thanh toán</span>
              <span className="text-blue-600">
                {new Intl.NumberFormat('vi-VN').format(quote ? quote.totalVnd : fallbackTotal)} ₫
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          id="proceed-booking-btn"
          onClick={handleProceedBooking}
          disabled={isOwnVehicle || loading || !!errorMsg || !quote}
          className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-700 transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed"
        >
          {isOwnVehicle
            ? 'Bạn không thể thuê xe của chính mình'
            : loading
              ? 'Đang tính giá...'
              : 'Tiến hành đặt xe'}
        </button>

        <p className="text-center text-[11px] text-slate-400">
          Chưa trừ tiền ngay. Bạn có thể kiểm tra thông tin ở bước tiếp theo.
        </p>
      </div>

      {isCheckoutOpen && vehicle && (
        <CheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          vehicle={vehicle}
          startAt={startAt}
          endAt={endAt}
          insurancePackage={insurance}
          expectedTotalVnd={quote ? quote.totalVnd : fallbackTotal}
        />
      )}
    </div>
  );
}
