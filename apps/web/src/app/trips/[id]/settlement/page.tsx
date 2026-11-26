'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { fetchDepositSettlementApi, type DepositSettlement } from '../../../../lib/api';

export default function TripSettlementPage({ params }: { params?: { id?: string } }) {
  const routerParams = useParams();
  const id = (routerParams?.id as string) || (params as any)?.id || '';
  const [settlement, setSettlement] = useState<DepositSettlement | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDepositSettlementApi(id)
      .then((data) => {
        if (data) setSettlement(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <main className="site-container py-8 max-w-xl mx-auto">
      <div className="mb-6">
        <Link href={`/trips/${id}`} className="text-xs text-blue-600 hover:underline">
          ← Quay lại chi tiết chuyến đi
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">Quyết toán tiền cọc thuê xe</h1>
        <p className="text-sm text-slate-500">
          Chi tiết nghiệm thu tiền cọc và hoàn trả sau khi kết thúc chuyến đi.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <span className="text-xs font-semibold text-slate-500">Mã đơn đặt xe:</span>
          <span className="text-xs font-mono font-bold text-slate-800">#{id.slice(0, 8)}</span>
        </div>

        {loading ? (
          <div className="animate-pulse space-y-3">
            <div className="h-6 bg-slate-100 rounded" />
            <div className="h-6 bg-slate-100 rounded" />
          </div>
        ) : settlement ? (
          <div className="space-y-4 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Tiền cọc ban đầu:</span>
              <span className="font-bold text-slate-900">
                {Number(settlement.depositVnd).toLocaleString('vi-VN')} đ
              </span>
            </div>
            <div className="flex justify-between text-rose-600">
              <span>Phí vệ sinh (nếu có):</span>
              <span className="font-semibold">
                -{Number(settlement.breakdown.cleaningFeeVnd).toLocaleString('vi-VN')} đ
              </span>
            </div>
            <div className="flex justify-between text-rose-600">
              <span>Phụ phí phát sinh khác:</span>
              <span className="font-semibold">
                -{Number(settlement.breakdown.otherSurchargeVnd).toLocaleString('vi-VN')} đ
              </span>
            </div>
            <div className="pt-4 border-t border-slate-100 flex justify-between items-baseline">
              <span className="text-sm font-bold text-slate-900">Số tiền cọc hoàn lại:</span>
              <span className="text-xl font-bold text-emerald-600">
                {Number(settlement.refundAmountVnd).toLocaleString('vi-VN')} đ
              </span>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500">
              Trạng thái: <strong>{settlement.status}</strong> • Ghi chú:{' '}
              {typeof settlement.breakdown.damageNotes === 'string' &&
              settlement.breakdown.damageNotes
                ? settlement.breakdown.damageNotes
                : 'Không có hư hại, cọc hoàn tất 100%'}
            </div>
          </div>
        ) : (
          <div className="text-center py-6">
            <p className="text-xs text-slate-500">
              Chuyến đi chưa hoàn tất hoặc tiền cọc đang được tính toán quyết toán tự động.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
