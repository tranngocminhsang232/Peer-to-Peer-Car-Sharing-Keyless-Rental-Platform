'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  fetchOwnerVehicles,
  fetchBookingsApi,
  type OwnerVehicle,
  type Booking,
} from '../../lib/api';

export default function OwnerDashboardPage() {
  const [vehicles, setVehicles] = useState<OwnerVehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchOwnerVehicles().catch(() => []),
      fetchBookingsApi({ perspective: 'owner' }).catch(() => ({ data: [] })),
    ])
      .then(([vList, bList]) => {
        setVehicles(vList || []);
        setBookings(bList.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const pendingRequests = bookings.filter((b) => b.status === 'REQUESTED');
  const activeTrips = bookings.filter((b) => b.status === 'IN_PROGRESS' || b.status === 'APPROVED');
  const completedTrips = bookings.filter((b) => b.status === 'COMPLETED');

  // Tính tổng doanh thu mô phỏng
  const totalRevenueVnd = completedTrips.reduce((acc, b) => {
    return acc + (b.pricingSnapshot ? Number(b.pricingSnapshot.subtotalVnd) : 0);
  }, 0);

  return (
    <main className="site-container py-8 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
            Cổng quản lý chủ xe
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-2">Bảng điều khiển & Doanh thu</h1>
          <p className="text-sm text-slate-500">
            Quản lý đội xe cho thuê, duyệt yêu cầu khách và theo dõi doanh thu.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/owner/vehicles/new"
            className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
          >
            + Đăng thêm xe mới
          </Link>
          <Link
            href="/owner/requests"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 relative shadow-sm"
          >
            Yêu cầu thuê ({pendingRequests.length})
            {pendingRequests.length > 0 && (
              <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-rose-500 animate-pulse" />
            )}
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Số xe sở hữu</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {loading ? '...' : vehicles.length}
          </p>
          <span className="text-[11px] text-emerald-600 font-medium">Đang sẵn sàng cho thuê</span>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Yêu cầu chờ duyệt</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {loading ? '...' : pendingRequests.length}
          </p>
          <Link href="/owner/requests" className="text-[11px] text-blue-600 hover:underline">
            Xử lý ngay →
          </Link>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Chuyến đang chạy</span>
          <p className="text-2xl font-bold text-blue-600 mt-1">
            {loading ? '...' : activeTrips.length}
          </p>
          <span className="text-[11px] text-slate-400">Khách đang sử dụng xe</span>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Doanh thu tạm tính</span>
          <p className="text-xl font-bold text-emerald-600 mt-1">
            {loading ? '...' : totalRevenueVnd.toLocaleString('vi-VN')} đ
          </p>
          <span className="text-[11px] text-slate-400">
            Từ {completedTrips.length} chuyến hoàn tất
          </span>
        </div>
      </div>

      {/* Quick Nav / Recent vehicles */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Danh sách xe của bạn</h2>
          <Link href="/owner/vehicles" className="text-xs text-blue-600 font-bold hover:underline">
            Xem tất cả ({vehicles.length}) →
          </Link>
        </div>

        {loading ? (
          <div className="animate-pulse h-24 bg-slate-100 rounded-xl" />
        ) : vehicles.length === 0 ? (
          <div className="text-center py-8">
            <span className="text-3xl">🚗</span>
            <p className="text-sm text-slate-500 mt-2">Bạn chưa đăng chiếc xe nào để cho thuê.</p>
            <Link
              href="/owner/vehicles/new"
              className="mt-4 inline-block rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Đăng xe đầu tiên ngay
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {vehicles.slice(0, 4).map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between p-3.5 border border-slate-100 rounded-xl bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-14 rounded-lg bg-slate-200 flex items-center justify-center text-lg">
                    🚗
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {v.brand} {v.model} ({v.year})
                    </h3>
                    <p className="text-xs text-slate-500">
                      {v.city} • {Number(v.pricePerDayVnd).toLocaleString('vi-VN')} đ/ngày
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    v.status === 'PUBLISHED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {v.status === 'PUBLISHED' ? 'Đang hiển thị' : 'Chưa publish'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
