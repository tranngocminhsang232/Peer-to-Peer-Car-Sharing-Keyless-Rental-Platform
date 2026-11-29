'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { fetchVehicleById, type VehicleDetail } from '../../../lib/api';
import { VehicleGallery } from '../../../components/VehicleGallery';
import { PricingQuoteWidget } from '../../../components/PricingQuoteWidget';

export default function VehicleDetailPage() {
  const params = useParams();
  const vehicleId = params.id as string;

  const [vehicle, setVehicle] = useState<VehicleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!vehicleId) return;
    setLoading(true);
    setError(false);

    fetchVehicleById(vehicleId)
      .then((data) => {
        setVehicle(data);
      })
      .catch(() => {
        setError(true);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [vehicleId]);

  if (loading) {
    return (
      <main className="site-container py-12 text-center" aria-busy="true">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
        <p className="mt-3 text-slate-600 text-sm">Đang tải thông tin xe...</p>
      </main>
    );
  }

  if (error || !vehicle) {
    return (
      <main className="site-container py-16 text-center">
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="text-5xl mb-3">🚗💨</div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">Không tìm thấy xe</h1>
          <p className="text-sm text-slate-500 mb-6">
            Chiếc xe bạn đang tìm kiếm không tồn tại hoặc tạm thời ngừng cho thuê trên hệ thống.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            ← Quay lại danh sách xe
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="site-container py-6">
      <nav className="mb-4 text-xs text-slate-500" aria-label="Breadcrumb">
        <ol className="flex items-center space-x-2">
          <li>
            <Link href="/" className="hover:text-blue-600">
              Trang chủ
            </Link>
          </li>
          <li>/</li>
          <li>
            <Link href="/" className="hover:text-blue-600">
              Danh sách xe
            </Link>
          </li>
          <li>/</li>
          <li className="font-semibold text-slate-800">
            {vehicle.brand} {vehicle.model}
          </li>
        </ol>
      </nav>

      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {vehicle.brand} {vehicle.model}{' '}
            <span className="text-slate-400 font-normal text-xl">({vehicle.year})</span>
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <span className="flex items-center gap-1 text-amber-600 font-semibold">
              ★ {vehicle.ratingAverage > 0 ? vehicle.ratingAverage.toFixed(1) : 'Mới'} (
              {vehicle.reviewCount} đánh giá)
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">📍 {vehicle.city}</span>
            <span>•</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {vehicle.carType}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 xl:col-span-8 space-y-8">
          <VehicleGallery
            vehicleId={vehicle.id}
            brand={vehicle.brand}
            model={vehicle.model}
            photoUrls={vehicle.photoUrls}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Thông số kỹ thuật</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-xs text-slate-500 mb-1">Hộp số</span>
                <span className="font-semibold text-slate-800">
                  {vehicle.transmission === 'AUTO' ? 'Số tự động' : 'Số sàn'}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-xs text-slate-500 mb-1">Số chỗ ngồi</span>
                <span className="font-semibold text-slate-800">{vehicle.seats} chỗ</span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-xs text-slate-500 mb-1">Loại xe</span>
                <span className="font-semibold text-slate-800">{vehicle.carType}</span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-xs text-slate-500 mb-1">Khu vực</span>
                <span className="font-semibold text-slate-800">{vehicle.city}</span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-xs text-slate-500 mb-1">Truy cập khóa</span>
                <span className="font-semibold text-slate-800">
                  {vehicle.keylessSupported ? 'Khóa ảo Keyless' : 'Chìa khóa cơ'}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-xs text-slate-500 mb-1">Năm sản xuất</span>
                <span className="font-semibold text-slate-800">{vehicle.year}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 mb-3">Mô tả của chủ xe</h2>
            <p className="text-sm leading-relaxed text-slate-600 whitespace-pre-line">
              {vehicle.description ||
                'Xe gia đình giữ gìn cẩn thận, nội thất sạch sẽ thơm tho, bảo dưỡng định kỳ chính hãng. Hỗ trợ giao nhận xe linh hoạt tại khu vực trung tâm.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 mb-3">Tiện nghi trên xe</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm text-slate-700">
              {vehicle.amenities && vehicle.amenities.length > 0 ? (
                vehicle.amenities.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    ✓ {item}
                  </div>
                ))
              ) : (
                <>
                  <div className="flex items-center gap-2">✓ Bản đồ GPS dẫn đường</div>
                  <div className="flex items-center gap-2">✓ Kết nối Bluetooth / Apple CarPlay</div>
                  <div className="flex items-center gap-2">✓ Camera lùi an toàn</div>
                  <div className="flex items-center gap-2">✓ Cảm biến áp suất lốp</div>
                  <div className="flex items-center gap-2">✓ Điều hòa 2 vùng độc lập</div>
                  <div className="flex items-center gap-2">✓ Túi khí an toàn</div>
                </>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 mb-3">Quy định thuê xe</h2>
            <ul className="list-disc list-inside space-y-1.5 text-sm text-slate-600">
              <li>
                Người thuê phải có Giấy phép lái xe (GPLX) hạng B1/B2 còn hiệu lực và CCCD hợp lệ.
              </li>
              <li>
                Không hút thuốc lá, không chở chất cấm hoặc hàng hóa có mùi nồng trong khoang xe.
              </li>
              <li>Hoàn trả xe đúng thời gian và lượng nhiên liệu/pin tương đương lúc nhận xe.</li>
              <li>
                Tiền đặt cọc xe sẽ được hoàn trả tự động sau khi hoàn tất thủ tục bàn giao xe.
              </li>
            </ul>
          </div>
        </section>

        <aside className="lg:col-span-5 xl:col-span-4 sticky top-6">
          <PricingQuoteWidget
            vehicleId={vehicle.id}
            pricePerDayVnd={vehicle.pricePerDayVnd}
            keylessSupported={vehicle.keylessSupported}
            vehicle={vehicle}
          />
        </aside>
      </div>
    </main>
  );
}
