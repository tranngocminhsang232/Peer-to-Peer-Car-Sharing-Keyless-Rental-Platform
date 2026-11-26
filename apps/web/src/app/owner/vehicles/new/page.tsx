'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../../lib/auth-context';
import { createVehicle, fetchCsrfToken } from '../../../../lib/api';

export default function NewVehiclePage() {
  const router = useRouter();
  const { csrfToken } = useAuth();

  const [brand, setBrand] = useState('VinFast');
  const [model, setModel] = useState('VF8 Plus');
  const [licensePlate, setLicensePlate] = useState('51K-888.99');
  const [pickupAddress, setPickupAddress] = useState('123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh');
  const [year, setYear] = useState(2024);
  const [city, setCity] = useState<'TP. Hồ Chí Minh' | 'Hà Nội' | 'Đà Nẵng'>('TP. Hồ Chí Minh');
  const [carType, setCarType] = useState<'SEDAN' | 'SUV' | 'HATCHBACK' | 'MPV' | 'CROSSOVER'>(
    'SUV',
  );
  const [transmission, setTransmission] = useState<'AUTO' | 'MANUAL'>('AUTO');
  const [seats, setSeats] = useState(5);
  const [pricePerDayVnd, setPricePerDayVnd] = useState(1200000);
  const [keylessSupported, setKeylessSupported] = useState(true);
  const [description, setDescription] = useState(
    'Xe điện gia đình cao cấp, nội thất da sang trọng, hỗ trợ mở khóa qua app.',
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      await createVehicle(
        {
          brand,
          model,
          year: Number(year),
          licensePlate,
          city,
          pickupAddress,
          carType,
          transmission,
          seats: Number(seats),
          pricePerDayVnd: Number(pricePerDayVnd),
          keylessSupported,
          description,
          amenities: ['GPS', 'BLUETOOTH', 'BACKUP_CAMERA', 'DASH_CAM'],
          photoMediaIds: [],
        },
        token,
      );

      // Đăng xe thành công, chuyển hướng về danh sách xe
      router.push('/owner/vehicles');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể tạo phương tiện. Vui lòng kiểm tra lại thông tin!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="site-container py-8 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/owner/vehicles" className="text-xs text-blue-600 hover:underline">
          ← Về danh sách xe
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">Đăng ký phương tiện cho thuê</h1>
        <p className="text-sm text-slate-500">
          Cung cấp thông tin xe chi tiết để khách hàng tin tưởng và chọn thuê.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hãng xe</label>
            <input
              type="text"
              required
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Dòng xe / Model
            </label>
            <input
              type="text"
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Năm sản xuất</label>
            <input
              type="number"
              required
              min={2010}
              max={2026}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kiểu xe</label>
            <select
              value={carType}
              onChange={(e) => setCarType(e.target.value as any)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="SEDAN">Sedan</option>
              <option value="SUV">SUV</option>
              <option value="HATCHBACK">Hatchback</option>
              <option value="MPV">MPV</option>
              <option value="CROSSOVER">Crossover</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Số chỗ ngồi</label>
            <input
              type="number"
              required
              min={2}
              max={16}
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hộp số</label>
            <select
              value={transmission}
              onChange={(e) => setTransmission(e.target.value as any)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="AUTO">Số tự động</option>
              <option value="MANUAL">Số sàn</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Thành phố bàn giao xe
            </label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value as any)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
              <option value="Hà Nội">Hà Nội</option>
              <option value="Đà Nẵng">Đà Nẵng</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Biển số xe</label>
            <input
              type="text"
              required
              value={licensePlate}
              onChange={(e) => setLicensePlate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Địa chỉ đón/trả xe
            </label>
            <input
              type="text"
              required
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Đơn giá thuê theo ngày (VND)
          </label>
          <input
            type="number"
            required
            step={50000}
            min={100000}
            value={pricePerDayVnd}
            onChange={(e) => setPricePerDayVnd(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none font-bold text-blue-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả chi tiết</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={keylessSupported}
              onChange={(e) => setKeylessSupported(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Tích hợp thiết bị điều khiển từ xa Keyless Simulator (Mở khóa qua ứng dụng)</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm mt-2"
        >
          {submitting ? 'Đang tạo hồ sơ xe...' : 'Đăng ký xe cho thuê'}
        </button>
      </form>
    </main>
  );
}
