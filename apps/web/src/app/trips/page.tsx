'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { fetchBookingsApi, type Booking } from '../../lib/api';
import { formatDateTime } from '../../lib/format-date';

export default function TripsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  useEffect(() => {
    fetchBookingsApi({ perspective: 'renter' })
      .then((res) => {
        if (res && res.data) {
          setBookings(res.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredBookings =
    filterStatus === 'ALL' ? bookings : bookings.filter((b) => b.status === filterStatus);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'REQUESTED':
        return (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            ⏳ Đang chờ duyệt
          </span>
        );
      case 'APPROVED':
        return (
          <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">
            ✓ Đã xác nhận
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            🚗 Đang diễn ra
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
            ✓ Đã hoàn thành
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
            ✕ Đã hủy
          </span>
        );
      case 'REJECTED':
        return (
          <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
            ✕ Bị từ chối
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
            {status}
          </span>
        );
    }
  };

  return (
    <main className="site-container py-8 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Chuyến đi của tôi</h1>
          <p className="text-sm text-slate-500">
            Quản lý các lượt thuê xe, theo dõi trạng thái và tiến độ chuyến đi.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
        >
          + Đặt thêm xe mới
        </Link>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 border-b border-slate-200 text-xs font-semibold">
        {[
          { key: 'ALL', label: 'Tất cả chuyến' },
          { key: 'REQUESTED', label: 'Chờ duyệt' },
          { key: 'APPROVED', label: 'Đã xác nhận' },
          { key: 'IN_PROGRESS', label: 'Đang đi' },
          { key: 'COMPLETED', label: 'Hoàn thành' },
          { key: 'CANCELLED', label: 'Đã hủy' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterStatus(tab.key)}
            className={`px-3.5 py-1.5 rounded-full whitespace-nowrap transition-colors ${
              filterStatus === tab.key
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="animate-pulse h-32 rounded-2xl bg-slate-100 border border-slate-200"
            />
          ))}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <span className="text-4xl">🧳</span>
          <h2 className="text-lg font-bold text-slate-900 mt-3">Chưa có chuyến đi nào</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {filterStatus === 'ALL'
              ? 'Bạn chưa có lượt đặt xe nào trên hệ thống. Hãy khám phá danh sách xe và lên lịch trình ngay!'
              : `Không tìm thấy chuyến đi nào ở trạng thái đã chọn.`}
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Khám phá xe ngay →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="h-14 w-20 rounded-xl bg-slate-100 flex items-center justify-center text-2xl shrink-0">
                  🚗
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono text-slate-400">#{b.id.slice(0, 8)}</span>
                    {getStatusBadge(b.status)}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {b.vehicle
                      ? `${b.vehicle.brand} ${b.vehicle.model} (${b.vehicle.year})`
                      : 'Xe tự lái'}
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      📅 Nhận: <strong>{formatDateTime(b.startAt)}</strong>
                    </span>
                    <span>
                      📅 Trả: <strong>{formatDateTime(b.endAt)}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                <div className="text-right">
                  <span className="block text-[11px] text-slate-400 font-semibold uppercase">
                    Tổng chi phí
                  </span>
                  <span className="text-base font-bold text-blue-600">
                    {b.pricingSnapshot
                      ? Number(b.pricingSnapshot.totalVnd).toLocaleString('vi-VN')
                      : '0'}{' '}
                    đ
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {(b.status === 'APPROVED' || b.status === 'IN_PROGRESS') && (
                    <Link
                      href={`/trips/${b.id}/keyless`}
                      className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
                    >
                      📱 Keyless
                    </Link>
                  )}
                  <Link
                    href={`/trips/${b.id}`}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm"
                  >
                    Chi tiết →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
