'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../lib/auth-context';
import {
  fetchOwnerVehicles,
  publishVehicle,
  fetchCsrfToken,
  type OwnerVehicle,
} from '../../../lib/api';

export default function OwnerVehiclesPage() {
  const { csrfToken } = useAuth();
  const [vehicles, setVehicles] = useState<OwnerVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadVehicles = () => {
    setLoading(true);
    fetchOwnerVehicles()
      .then((data) => setVehicles(data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadVehicles();
  }, []);

  const handlePublish = async (id: string) => {
    setPublishingId(id);
    setMsg(null);
    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      await publishVehicle(id, token);
      setMsg('Đã phát hành xe lên sàn tìm kiếm thành công!');
      loadVehicles();
    } catch (err: any) {
      setMsg(err?.message || 'Không thể phát hành xe. Vui lòng kiểm tra lại!');
    } finally {
      setPublishingId(null);
    }
  };

  return (
    <main className="site-container py-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link href="/owner" className="text-xs text-blue-600 hover:underline">
            ← Về Dashboard chủ xe
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-2">Đội xe cho thuê của bạn</h1>
          <p className="text-sm text-slate-500">
            Quản lý trạng thái xe và phát hành cho khách thuê trên sàn.
          </p>
        </div>
        <Link
          href="/owner/vehicles/new"
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
        >
          + Đăng xe mới
        </Link>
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
      ) : vehicles.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <span className="text-4xl">🚗</span>
          <h2 className="text-lg font-bold text-slate-900 mt-3">Chưa có phương tiện nào</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Bắt đầu kiếm thêm thu nhập từ xe nhàn rỗi bằng cách tạo hồ sơ xe đầu tiên.
          </p>
          <Link
            href="/owner/vehicles/new"
            className="mt-5 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Đăng ký xe ngay →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {vehicles.map((v) => (
            <div
              key={v.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="h-14 w-20 rounded-xl bg-slate-100 flex items-center justify-center text-2xl shrink-0">
                  🚗
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono text-slate-400">ID: {v.id.slice(0, 8)}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        v.status === 'PUBLISHED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {v.status === 'PUBLISHED' ? '✓ Đang hoạt động' : 'Chưa publish'}
                    </span>
                    {v.keylessSupported && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                        📱 Keyless
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {v.brand} {v.model} ({v.year})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Khu vực: {v.city} • Loại xe: {v.carType} • Số chỗ: {v.seats} chỗ
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                <div className="text-right">
                  <span className="block text-[11px] text-slate-400 font-semibold uppercase">
                    Đơn giá
                  </span>
                  <span className="text-base font-bold text-blue-600">
                    {Number(v.pricePerDayVnd).toLocaleString('vi-VN')} đ/ngày
                  </span>
                </div>

                {v.status !== 'PUBLISHED' && (
                  <button
                    onClick={() => handlePublish(v.id)}
                    disabled={publishingId === v.id}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
                  >
                    {publishingId === v.id ? 'Đang phát hành...' : 'Phát hành (Publish)'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
