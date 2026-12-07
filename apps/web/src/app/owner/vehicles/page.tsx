'use client';

import { OwnerCalendar } from '../../../components/OwnerCalendar';
import { Icon } from '../../../components/Icon';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../lib/auth-context';
import {
  fetchOwnerVehicles,
  publishVehicle,
  unpublishVehicle,
  OwnerVehicle,
} from '../../../lib/api';

export default function OwnerVehiclesPage() {
  const { user, csrfToken, isLoading: isAuthLoading } = useAuth();
  const isKycVerified = user?.kycStatus === 'VERIFIED';
  const [vehicles, setVehicles] = useState<OwnerVehicle[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadVehicles = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOwnerVehicles();
      setVehicles(data);
    } catch (err: any) {
      setError(err.message || 'Không thể tải danh sách xe');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles();
  }, []);

  const handleStatusChange = async (vehicleId: string, active: boolean) => {
    if (active && !isKycVerified) {
      setError('Bạn cần được xác thực KYC trước khi cho thuê xe.');
      return;
    }
    if (updatingId || !csrfToken) return;
    setError(null);
    setActionMessage(null);
    setUpdatingId(vehicleId);
    try {
      const updated = await (active ? publishVehicle : unpublishVehicle)(vehicleId, csrfToken);
      setVehicles((current) => current.map((v) => (v.id === vehicleId ? updated : v)));
      setActionMessage(
        active
          ? 'Xe đã hoạt động và có thể nhận đặt mới.'
          : 'Đã tạm ngừng cho thuê. Các chuyến đã đặt vẫn được giữ nguyên.',
      );
    } catch (err: any) {
      setError(err.message || 'Không thể đổi trạng thái xe. Vui lòng thử lại.');
    } finally {
      setUpdatingId(null);
    }
  };

  const formatVnd = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount) + ' đ';
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Header */}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"
      >
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Danh sách xe cho thuê</h1>
            <p className="mt-1 text-sm text-slate-500">
              Quản lý đội xe, cập nhật biểu giá và trạng thái phát hành xe trên nền tảng.
            </p>
          </div>

          <Link
            id="owner-add-vehicle-btn"
            href={isKycVerified ? '/owner/vehicles/new' : '/profile/kyc'}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 transition"
          >
            <span>+</span> {isKycVerified ? 'Đăng xe mới' : 'Xác thực để đăng xe'}
          </Link>
        </div>

        {!isAuthLoading && !isKycVerified && (
          <div
            role="status"
            className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            Chủ xe cần được duyệt KYC trước khi đăng xe hoặc nhận đơn thuê mới. Bạn vẫn có thể xem
            xe và tạm ngừng cho thuê.{' '}
            <Link href="/profile/kyc" className="font-semibold underline">
              Xác thực KYC
            </Link>
          </div>
        )}

        {error && (
          <div
            id="owner-error-alert"
            role="alert"
            className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {actionMessage && (
          <div
            id="owner-success-alert"
            role="status"
            className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            {actionMessage}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-slate-400">Đang tải danh sách xe...</div>
        ) : error && vehicles.length === 0 ? (
          <div className="result-state">
            <h2 className="text-lg font-semibold">Chưa thể tải xe của bạn</h2>
            <p>Thử lại để xem danh sách xe và trạng thái cho thuê.</p>
            <button type="button" className="button button-primary" onClick={loadVehicles}>
              Thử lại
            </button>
          </div>
        ) : vehicles.length === 0 ? (
          /* Empty State */
          <div
            id="owner-empty-state"
            className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 text-2xl font-semibold">
              <Icon name="car" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-800">
              Bạn chưa đăng chiếc xe nào
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Đăng ký xe cho thuê ngay hôm nay để bắt đầu tạo thu nhập thụ động cùng Car Sharing.
            </p>
            <div className="mt-6">
              <Link
                href="/owner/vehicles/new"
                className="inline-flex items-center rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                Đăng ký xe đầu tiên
              </Link>
            </div>
          </div>
        ) : (
          /* Vehicle Table / Cards */
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((v) => (
              <div
                key={v.id}
                id={`owner-vehicle-card-${v.id}`}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white transition"
              >
                <div className="relative h-36 w-full overflow-hidden bg-slate-100">
                  <img
                    src={v.coverImageUrl || `/images/vehicles/${v.id}/cover.jpg`}
                    alt={`${v.brand} ${v.model}`}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      if (
                        e.currentTarget.getAttribute('src') !== '/images/vehicles/default-car.jpg'
                      ) {
                        e.currentTarget.src = '/images/vehicles/default-car.jpg';
                      }
                    }}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        id={`vehicle-status-${v.id}`}
                        className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                          v.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : v.status === 'DRAFT'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {v.status === 'PUBLISHED'
                          ? 'ĐANG HOẠT ĐỘNG'
                          : v.status === 'DRAFT'
                            ? 'BẢN NHÁP'
                            : 'KHÔNG HOẠT ĐỘNG'}
                      </span>
                      <span className="font-mono text-sm font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        {v.plateNormalized}
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-semibold text-slate-900">
                      {v.brand} {v.model} ({v.year})
                    </h3>

                    <p className="mt-1 text-sm text-slate-500 line-clamp-1">{v.pickupAddress}</p>

                    <div className="mt-4 flex flex-wrap gap-2 text-sm text-slate-600">
                      <span className="rounded-md bg-slate-100 px-2 py-1 font-medium">
                        {v.carType}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-1 font-medium">
                        {v.transmission}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-1 font-medium">
                        {v.seats} chỗ
                      </span>
                      {v.keylessSupported && (
                        <span className="rounded-md bg-brand-50 px-2 py-1 font-semibold text-brand-700">
                          <Icon name="key" /> Keyless
                        </span>
                      )}
                    </div>

                    <div className="mt-4 text-sm text-slate-500">
                      Ảnh xe:{' '}
                      <span className="font-semibold text-slate-700">{v.photos.length} ảnh</span>
                    </div>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm text-slate-400">Giá thuê ngày</span>
                      <span className="text-base font-semibold text-brand-600">
                        {formatVnd(v.pricePerDayVnd)}
                      </span>
                    </div>

                    <OwnerCalendar vehicleId={v.id} />
                    {v.status !== 'PUBLISHED' && (
                      <button
                        id={`publish-btn-${v.id}`}
                        type="button"
                        onClick={() => handleStatusChange(v.id, true)}
                        disabled={Boolean(updatingId) || !csrfToken || !isKycVerified}
                        className="mt-3 w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition"
                      >
                        {updatingId === v.id
                          ? 'Đang cập nhật...'
                          : v.status === 'ARCHIVED'
                            ? 'Hoạt động trở lại'
                            : 'Đăng công khai (Publish)'}
                      </button>
                    )}
                    {v.status === 'PUBLISHED' && (
                      <button
                        id={`unpublish-btn-${v.id}`}
                        type="button"
                        onClick={() => handleStatusChange(v.id, false)}
                        disabled={Boolean(updatingId) || !csrfToken}
                        className="mt-3 w-full rounded-lg border border-slate-300 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {updatingId === v.id ? 'Đang cập nhật...' : 'Tạm ngừng cho thuê'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
