'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../lib/auth-context';
import {
  fetchBookingsApi,
  approveBookingApi,
  rejectBookingApi,
  fetchCsrfToken,
  type Booking,
} from '../../../lib/api';

export default function OwnerRequestsPage() {
  const { csrfToken } = useAuth();
  const [requests, setRequests] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadRequests = () => {
    setLoading(true);
    fetchBookingsApi({ perspective: 'owner' })
      .then((res) => {
        setRequests(res.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    setMsg(null);
    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      await approveBookingApi(id, token);
      setMsg('Đã phê duyệt yêu cầu đặt xe thành công! Khách hàng có thể bắt đầu nhận xe.');
      loadRequests();
    } catch (err: any) {
      setMsg(err?.message || 'Không thể duyệt yêu cầu. Vui lòng kiểm tra lại!');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    const reason = prompt('Nhập lý do từ chối yêu cầu thuê xe:', 'Chủ xe bận đột xuất');
    if (!reason) return;

    setProcessingId(id);
    setMsg(null);
    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      await rejectBookingApi(id, reason, token);
      setMsg('Đã từ chối yêu cầu đặt xe.');
      loadRequests();
    } catch (err: any) {
      setMsg(err?.message || 'Không thể từ chối yêu cầu.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <main className="site-container py-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <Link href="/owner" className="text-xs text-blue-600 hover:underline">
          ← Về Dashboard chủ xe
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">Yêu cầu thuê xe từ khách hàng</h1>
        <p className="text-sm text-slate-500">
          Xem xét và phê duyệt hoặc từ chối các lượt đặt xe của người thuê.
        </p>
      </div>

      {msg && (
        <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs font-semibold text-blue-800">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="animate-pulse h-28 rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <span className="text-4xl">📬</span>
          <h2 className="text-lg font-bold text-slate-900 mt-3">Không có yêu cầu thuê xe nào</h2>
          <p className="text-xs text-slate-500 mt-1">
            Khi khách hàng gửi yêu cầu thuê, thông tin sẽ hiển thị tại đây.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-mono text-slate-400">#{r.id.slice(0, 8)}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      r.status === 'REQUESTED'
                        ? 'bg-amber-100 text-amber-800'
                        : r.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {r.status === 'REQUESTED' ? '⏳ Chờ phê duyệt' : r.status}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {r.vehicle ? `${r.vehicle.brand} ${r.vehicle.model}` : 'Xe thuê'}
                </h3>
                <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-4">
                  <span>
                    Khách thuê: <strong>{r.renter?.name || 'Khách hàng'}</strong>
                  </span>
                  <span>Nhận: {new Date(r.startAt).toLocaleString('vi-VN')}</span>
                  <span>Trả: {new Date(r.endAt).toLocaleString('vi-VN')}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                <div className="text-right mr-2">
                  <span className="block text-[11px] text-slate-400 font-semibold uppercase">
                    Tổng thu
                  </span>
                  <span className="text-base font-bold text-emerald-600">
                    {r.pricingSnapshot
                      ? Number(r.pricingSnapshot.subtotalVnd).toLocaleString('vi-VN')
                      : '0'}{' '}
                    đ
                  </span>
                </div>

                {r.status === 'REQUESTED' && (
                  <>
                    <button
                      onClick={() => handleApprove(r.id)}
                      disabled={processingId === r.id}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
                    >
                      Duyệt cho thuê
                    </button>
                    <button
                      onClick={() => handleReject(r.id)}
                      disabled={processingId === r.id}
                      className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      Từ chối
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
