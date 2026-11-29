'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '../../../lib/auth-context';
import { useDialog } from '../../../lib/use-dialog';
import {
  fetchBookingDetailApi,
  cancelBookingApi,
  approveBookingApi,
  rejectBookingApi,
  fetchCsrfToken,
  type Booking,
} from '../../../lib/api';

export default function TripDetailPage({ params }: { params?: { id?: string } }) {
  const routerParams = useParams();
  const id = (routerParams?.id as string) || (params as any)?.id || '';
  const { user, csrfToken } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [approving, setApproving] = useState(false);
  const [cancelReason, setCancelReason] = useState('Khách đổi lịch trình');
  const [showCancelModal, setShowCancelModal] = useState(false);

  useDialog(
    showCancelModal,
    () => {
      if (!cancelling) setShowCancelModal(false);
    },
    'cancel-modal-content',
  );

  useEffect(() => {
    fetchBookingDetailApi(id)
      .then((data) => {
        if (data) setBooking(data);
      })
      .catch((err) => {
        setErrorMsg(err?.message || 'Không tìm thấy thông tin chuyến đi.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleCancelBooking = async () => {
    if (!booking) return;
    setCancelling(true);
    setActionMsg(null);

    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      const updated = await cancelBookingApi(booking.id, cancelReason, token);
      setBooking(updated);
      setShowCancelModal(false);
      setActionMsg('Đã hủy chuyến đi thành công!');
    } catch (err: any) {
      setActionMsg(err?.message || 'Không thể hủy chuyến. Vui lòng kiểm tra lại điều kiện hủy!');
    } finally {
      setCancelling(false);
    }
  };

  const handleOwnerApprove = async () => {
    if (!booking) return;
    setApproving(true);
    setActionMsg(null);
    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      const updated = await approveBookingApi(booking.id, token);
      setBooking(updated);
      setActionMsg('✓ Đã phê duyệt yêu cầu đặt xe thành công! Khách hàng có thể bắt đầu nhận xe qua Keyless.');
    } catch (err: any) {
      setActionMsg(err?.message || 'Không thể duyệt yêu cầu. Vui lòng kiểm tra lại quyền chủ xe!');
    } finally {
      setApproving(false);
    }
  };

  const handleOwnerReject = async () => {
    if (!booking) return;
    const reason = prompt('Nhập lý do từ chối yêu cầu thuê xe:', 'Chủ xe bận đột xuất');
    if (!reason) return;

    setApproving(true);
    setActionMsg(null);
    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      const updated = await rejectBookingApi(booking.id, reason, token);
      setBooking(updated);
      setActionMsg('Đã từ chối yêu cầu đặt xe.');
    } catch (err: any) {
      setActionMsg(err?.message || 'Không thể từ chối yêu cầu.');
    } finally {
      setApproving(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'REQUESTED':
        return (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            ⏳ Đang chờ chủ xe duyệt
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
            🚗 Đang trong chuyến đi
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
            ✓ Chuyến đi hoàn tất
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
            ✕ Chuyến đi đã hủy
          </span>
        );
      case 'REJECTED':
        return (
          <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
            ✕ Chủ xe từ chối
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

  if (loading) {
    return (
      <main className="site-container py-8 max-w-4xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-slate-200 rounded w-1/4"></div>
          <div className="h-4 bg-slate-200 rounded w-1/2"></div>
          <div className="h-64 bg-slate-100 rounded-2xl"></div>
        </div>
      </main>
    );
  }

  if (errorMsg || !booking) {
    return (
      <main className="site-container py-12 text-center max-w-xl mx-auto">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <span className="text-4xl">⚠️</span>
          <h1 className="text-xl font-bold text-slate-900 mt-3">Không tìm thấy chuyến đi</h1>
          <p className="text-xs text-slate-500 mt-2">
            {errorMsg || 'Mã đơn đặt xe không tồn tại hoặc bạn không có quyền xem.'}
          </p>
          <Link
            href="/trips"
            className="mt-6 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            ← Về danh sách chuyến đi
          </Link>
        </div>
      </main>
    );
  }

  const isRenter = user && user.id === booking.renterId;
  const isOwnerOrAdmin =
    user && (user.id === booking.ownerId || Boolean(user.email?.includes('admin')));
  const canCancel = isRenter && (booking.status === 'REQUESTED' || booking.status === 'APPROVED');

  return (
    <main className="site-container py-8 max-w-4xl mx-auto">
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link href="/trips" className="text-xs text-blue-600 hover:underline">
            ← Về danh sách chuyến đi
          </Link>
          <div className="flex items-center gap-3 mt-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Chi tiết chuyến #{booking.id.slice(0, 8)}
            </h1>
            {getStatusBadge(booking.status)}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Khởi tạo lúc: {new Date(booking.createdAt).toLocaleString('vi-VN')}
          </p>
        </div>

        {/* Các action tương ứng trạng thái */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick action cho Chủ xe hoặc Admin khi đơn đang REQUESTED */}
          {booking.status === 'REQUESTED' && isOwnerOrAdmin && (
            <>
              <button
                type="button"
                onClick={handleOwnerApprove}
                disabled={approving}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 flex items-center gap-1.5 disabled:opacity-50"
              >
                {approving ? 'Đang duyệt...' : '✓ Duyệt cho thuê'}
              </button>
              <button
                type="button"
                onClick={handleOwnerReject}
                disabled={approving}
                className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 flex items-center gap-1.5 disabled:opacity-50"
              >
                ✕ Từ chối
              </button>
            </>
          )}

          {canCancel && (
            <button
              id="cancel-booking-btn"
              type="button"
              onClick={() => setShowCancelModal(true)}
              className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              Hủy đặt xe
            </button>
          )}

          {/* Action cho Keyless & Biên bản bàn giao */}
          {(booking.status === 'APPROVED' || booking.status === 'IN_PROGRESS') && (
            <>
              <Link
                href={`/trips/${booking.id}/keyless`}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 flex items-center gap-1.5"
              >
                📱 Mở khóa ảo Keyless
              </Link>
              <Link
                href={`/trips/${booking.id}/inspection`}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 shadow-sm"
              >
                📋 Biên bản bàn giao
              </Link>
            </>
          )}

          {/* Action sau khi chuyến đi hoàn tất */}
          {booking.status === 'COMPLETED' && (
            <>
              <Link
                href={`/trips/${booking.id}/settlement`}
                className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 flex items-center gap-1.5"
              >
                💰 Quyết toán tiền cọc
              </Link>
              <Link
                href={`/trips/${booking.id}/review`}
                className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 flex items-center gap-1.5"
              >
                ⭐ Đánh giá chuyến đi
              </Link>
            </>
          )}
        </div>
      </div>

      {actionMsg && (
        <div
          id="trip-action-msg"
          role="status"
          className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs font-semibold text-blue-800"
        >
          {actionMsg}
        </div>
      )}

      {/* Banner thông báo trạng thái REQUESTED */}
      {booking.status === 'REQUESTED' && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-3">
          <span className="text-xl">⏳</span>
          <div className="space-y-1">
            <h3 className="font-bold text-amber-950">Đang chờ Chủ xe phê duyệt (P2P Rental)</h3>
            <p className="text-amber-800 leading-relaxed">
              Bạn đã thanh toán cọc giữ chỗ thành công cho chuyến đi này. Yêu cầu đang được gửi đến Chủ xe{' '}
              <strong>{booking.owner?.name || 'Chủ xe'}</strong> để xem xét.
            </p>
            <p className="text-amber-700 text-[11px]">
              Sau khi Chủ xe phê duyệt (tại trang <Link href="/owner/requests" className="underline font-semibold">Chủ xe ➔ Yêu cầu thuê</Link>), hệ thống sẽ mở quyền <strong>Biên bản bàn giao (Check-in)</strong> và <strong>Khóa ảo Keyless</strong> để bạn bắt đầu nhận xe.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Cột trái: Thông tin xe & Lịch trình */}
        <div className="md:col-span-2 space-y-6">
          {/* Thông tin xe */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">Thông tin phương tiện</h2>
            <div className="flex items-center gap-4">
              <div className="h-16 w-24 rounded-xl bg-slate-100 flex items-center justify-center text-3xl shrink-0">
                🚗
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {booking.vehicle
                    ? `${booking.vehicle.brand} ${booking.vehicle.model} (${booking.vehicle.year})`
                    : 'Xe tự lái'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Khu vực bàn giao xe: {booking.vehicle?.city || 'TP. Hồ Chí Minh'}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Chủ xe: <strong>{booking.owner?.name || 'Chủ xe hệ thống'}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Lịch trình */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">Lịch trình nhận & trả xe</h2>
            <div className="grid grid-cols-2 gap-4 border border-slate-100 rounded-xl p-3.5 bg-slate-50">
              <div>
                <span className="block text-[11px] font-semibold uppercase text-slate-500">
                  Bắt đầu nhận xe
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {new Date(booking.startAt).toLocaleString('vi-VN')}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold uppercase text-slate-500">
                  Dự kiến trả xe
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {new Date(booking.endAt).toLocaleString('vi-VN')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải: Bảng chiết tính tài chính */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">Chi tiết thanh toán</h2>

            {booking.pricingSnapshot ? (
              <div className="space-y-3 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Tiền thuê xe (Tạm tính):</span>
                  <span className="font-semibold text-slate-900">
                    {Number(booking.pricingSnapshot.subtotalVnd).toLocaleString('vi-VN')} đ
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Phí dịch vụ & Bảo hiểm:</span>
                  <span className="font-semibold text-slate-900">
                    {Number(booking.pricingSnapshot.serviceFeeVnd).toLocaleString('vi-VN')} đ
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Tiền đặt cọc (Hoàn lại):</span>
                  <span className="font-semibold text-slate-900">
                    {Number(booking.pricingSnapshot.depositVnd).toLocaleString('vi-VN')} đ
                  </span>
                </div>
                <div className="pt-3 border-t border-slate-100 flex justify-between items-baseline">
                  <span className="text-sm font-bold text-slate-900">Tổng thanh toán:</span>
                  <span className="text-lg font-bold text-blue-600">
                    {Number(booking.pricingSnapshot.totalVnd).toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Không có dữ liệu chiết tính giá.</p>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
              * Hình thức: Mô phỏng Sandbox (đã ghi nhận giữ cọc an toàn).
            </div>
          </div>
        </div>
      </div>

      {/* Modal xác nhận hủy chuyến */}
      {showCancelModal && (
        <div
          id="cancel-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !cancelling) setShowCancelModal(false);
          }}
        >
          <div
            id="cancel-modal-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-modal-title"
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="cancel-modal-title" className="text-lg font-bold text-slate-900">
              Xác nhận hủy đặt xe
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Bạn có chắc chắn muốn hủy đơn đặt xe này không? Tiền cọc mô phỏng sẽ được giải phóng
              hoàn lại.
            </p>

            <div className="mt-4">
              <label
                htmlFor="cancel-modal-reason-select"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Lý do hủy
              </label>
              <select
                id="cancel-modal-reason-select"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs focus:border-blue-600 focus:outline-none"
              >
                <option value="Khách đổi lịch trình công tác">Khách đổi lịch trình công tác</option>
                <option value="Tìm được phương tiện khác">Tìm được phương tiện khác</option>
                <option value="Thời gian thuê không còn phù hợp">
                  Thời gian thuê không còn phù hợp
                </option>
                <option value="Lý do cá nhân khác">Lý do cá nhân khác</option>
              </select>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                id="cancel-modal-close-btn"
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Đóng
              </button>
              <button
                id="cancel-modal-confirm-btn"
                type="button"
                onClick={handleCancelBooking}
                disabled={cancelling}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {cancelling ? 'Đang hủy...' : 'Xác nhận hủy chuyến'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
