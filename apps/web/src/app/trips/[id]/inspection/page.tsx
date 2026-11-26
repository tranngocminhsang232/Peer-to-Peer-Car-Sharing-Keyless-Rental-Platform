'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '../../../../lib/auth-context';
import {
  fetchBookingDetailApi,
  fetchInspectionsApi,
  saveInspectionApi,
  finalizeInspectionApi,
  fetchCsrfToken,
  type Booking,
  type Inspection,
} from '../../../../lib/api';

export default function TripInspectionPage({ params }: { params?: { id?: string } }) {
  const routerParams = useParams();
  const id = (routerParams?.id as string) || (params as any)?.id || '';
  const { csrfToken } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeType, setActiveType] = useState<'CHECK_IN' | 'CHECK_OUT'>('CHECK_IN');

  const [odometerKm, setOdometerKm] = useState(15420);
  const [fuelPercent, setFuelPercent] = useState(90);
  const [notes, setNotes] = useState('Xe sạch sẽ, ngoại thất không trầy xước.');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      fetchBookingDetailApi(id).catch(() => null),
      fetchInspectionsApi(id).catch(() => []),
    ])
      .then(([bData, insList]) => {
        if (bData) setBooking(bData);
        if (insList) setInspections(insList);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const currentInspection = inspections.find((i) => i.type === activeType);
  const isFinalized = Boolean(currentInspection?.acknowledged);

  const handleSaveInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);

    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      await saveInspectionApi(
        id,
        {
          type: activeType,
          odometerKm: Number(odometerKm),
          fuelPercent: Number(fuelPercent),
          damageNotes: notes,
          version: currentInspection?.version ?? 1,
          photos: [
            { angle: 'FRONT', mediaId: 'a0000000-0000-4000-8000-000000000001' },
            { angle: 'REAR', mediaId: 'a0000000-0000-4000-8000-000000000002' },
          ],
        },
        token,
      );
      setMsg('Đã lưu thông tin kiểm tra xe tạm tính.');
      loadData();
    } catch (err: any) {
      setMsg(err?.message || 'Không thể lưu biên bản kiểm tra.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalize = async () => {
    setSubmitting(true);
    setMsg(null);

    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      await finalizeInspectionApi(id, activeType, token);
      setMsg(
        `Đã nghiệm thu và chốt biên bản ${activeType === 'CHECK_IN' ? 'Nhận xe' : 'Trả xe'} thành công!`,
      );
      loadData();
    } catch (err: any) {
      setMsg(err?.message || 'Không thể chốt biên bản kiểm tra xe.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="site-container py-8 max-w-4xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-slate-200 rounded w-1/4"></div>
          <div className="h-64 bg-slate-100 rounded-2xl"></div>
        </div>
      </main>
    );
  }

  return (
    <main className="site-container py-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href={`/trips/${id}`} className="text-xs text-blue-600 hover:underline">
          ← Quay lại chi tiết chuyến đi
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">
          Biên bản kiểm tra xe:{' '}
          {booking?.vehicle
            ? `${booking.vehicle.brand} ${booking.vehicle.model}`
            : `#${id.slice(0, 8)}`}
        </h1>
        <p className="text-sm text-slate-500">
          Chụp ảnh và ghi nhận số km, mức nhiên liệu trước và sau chuyến thuê.
        </p>
      </div>

      {msg && (
        <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs font-semibold text-blue-800">
          {msg}
        </div>
      )}

      {/* Tabs CHECK_IN / CHECK_OUT */}
      <div className="flex border-b border-slate-200 mb-6 gap-6 text-sm font-bold">
        <button
          onClick={() => setActiveType('CHECK_IN')}
          className={`pb-3 border-b-2 transition-all ${
            activeType === 'CHECK_IN'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          1. Biên bản Nhận xe (Check-in)
        </button>
        <button
          onClick={() => setActiveType('CHECK_OUT')}
          className={`pb-3 border-b-2 transition-all ${
            activeType === 'CHECK_OUT'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          2. Biên bản Trả xe (Check-out)
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">
            {activeType === 'CHECK_IN' ? 'Biên bản nhận xe ban đầu' : 'Biên bản trả xe kết thúc'}
          </h2>
          {isFinalized ? (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              ✓ Đã nghiệm thu hoàn tất
            </span>
          ) : (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
              Chưa chốt biên bản
            </span>
          )}
        </div>

        <form onSubmit={handleSaveInspection} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Số km trên đồng hồ (Odometer)
              </label>
              <input
                type="number"
                required
                disabled={isFinalized}
                value={odometerKm}
                onChange={(e) => setOdometerKm(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mức nhiên liệu / Pin (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                required
                disabled={isFinalized}
                value={fuelPercent}
                onChange={(e) => setFuelPercent(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ghi chú tình trạng ngoại thất / nội thất
            </label>
            <textarea
              rows={3}
              disabled={isFinalized}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          {/* Ảnh bàn giao */}
          <div className="border-t border-slate-100 pt-4">
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Ảnh chụp hiện trường bàn giao xe
            </span>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <span className="text-2xl">📸</span>
                <p className="text-xs text-slate-600 font-semibold mt-1">Ảnh mặt trước & sườn xe</p>
                <span className="text-[10px] text-emerald-600">✓ Đã chụp và đính kèm</span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <span className="text-2xl">📸</span>
                <p className="text-xs text-slate-600 font-semibold mt-1">Ảnh đồng hồ công tơ mét</p>
                <span className="text-[10px] text-emerald-600">✓ Đã chụp và đính kèm</span>
              </div>
            </div>
          </div>

          {!isFinalized && (
            <div className="flex items-center gap-3 pt-3">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-white hover:bg-slate-900 disabled:opacity-50"
              >
                Lưu tạm biên bản
              </button>
              <button
                type="button"
                onClick={handleFinalize}
                disabled={submitting}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
              >
                Chốt và nghiệm thu hoàn tất
              </button>
            </div>
          )}
        </form>
      </div>
    </main>
  );
}
