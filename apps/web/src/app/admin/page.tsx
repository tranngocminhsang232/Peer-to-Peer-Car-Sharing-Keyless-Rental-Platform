'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth-context';
import { AuthModal } from '../../components/AuthModal';
import {
  AdminDriverLicenseItem,
  fetchAdminDriverLicenses,
  verifyDriverLicenseApi,
} from '../../lib/api';

export default function AdminPage() {
  const { user, csrfToken, isLoading: isAuthLoading } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [licenses, setLicenses] = useState<AdminDriverLicenseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'VERIFIED' | 'REJECTED'>(
    'ALL',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Modal từ chối
  const [rejectingItem, setRejectingItem] = useState<AdminDriverLicenseItem | null>(null);
  const [rejectReason, setRejectReason] = useState(
    'Ảnh chụp GPLX bị mờ, không khớp thông tin số hiệu',
  );

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchAdminDriverLicenses();
      setLicenses(data);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Không thể tải danh sách hồ sơ giấy phép lái xe.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user?.id]);

  const handleApprove = async (item: AdminDriverLicenseItem) => {
    setActionLoadingId(item.userId);
    setFeedback(null);
    try {
      await verifyDriverLicenseApi(item.userId, { status: 'VERIFIED' }, csrfToken);
      setFeedback({
        type: 'success',
        text: `Đã phê duyệt thành công bằng lái xe cho khách hàng: ${item.fullName}`,
      });
      await loadData();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Lỗi khi phê duyệt hồ sơ.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectingItem) return;
    setActionLoadingId(rejectingItem.userId);
    setFeedback(null);
    try {
      await verifyDriverLicenseApi(
        rejectingItem.userId,
        { status: 'REJECTED', rejectionReason: rejectReason },
        csrfToken,
      );
      setFeedback({
        type: 'success',
        text: `Đã từ chối hồ sơ của: ${rejectingItem.fullName}`,
      });
      setRejectingItem(null);
      await loadData();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Lỗi khi từ chối hồ sơ.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const counts = useMemo(() => {
    return {
      all: licenses.length,
      pending: licenses.filter((l) => l.status === 'PENDING').length,
      verified: licenses.filter((l) => l.status === 'VERIFIED').length,
      rejected: licenses.filter((l) => l.status === 'REJECTED').length,
    };
  }, [licenses]);

  const filteredLicenses = useMemo(() => {
    return licenses.filter((item) => {
      const matchesStatus = filterStatus === 'ALL' || item.status === filterStatus;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.fullName.toLowerCase().includes(q) ||
        item.userEmail.toLowerCase().includes(q) ||
        item.licenseNumber.includes(q) ||
        item.userName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [licenses, filterStatus, searchQuery]);

  if (isAuthLoading) {
    return (
      <main id="main-content" tabIndex={-1} className="site-container py-12">
        <p role="status" className="text-slate-500">
          Đang tải thông tin quyền quản trị…
        </p>
      </main>
    );
  }

  const isAdmin = Boolean(
    user &&
    (user.email.toLowerCase().startsWith('admin') || user.name?.toLowerCase().includes('quản trị')),
  );

  if (!user || !isAdmin) {
    return (
      <main id="main-content" tabIndex={-1} className="site-container py-16">
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-2xl text-brand-700">
            🛡️
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">Hệ thống Quản trị CarShare</h1>
          <p className="mt-2 text-sm text-slate-500">
            {user
              ? `Tài khoản hiện tại (${user.email}) không có quyền Quản trị viên. Vui lòng đăng nhập với tài khoản Quản trị viên (admin@carsharing.local) để xét duyệt hồ sơ.`
              : 'Vui lòng đăng nhập với tài khoản Quản trị viên (admin@carsharing.local) để xét duyệt hồ sơ giấy phép lái xe.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              className="button button-primary"
              onClick={() => setAuthOpen(true)}
            >
              {user ? 'Đổi tài khoản Quản trị' : 'Đăng nhập ngay'}
            </button>
            <Link href="/" className="button button-secondary">
              Về trang chủ
            </Link>
          </div>
        </div>
        <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-brand-700 px-2.5 py-0.5 text-xs font-semibold text-white">
                ADMIN PORTAL
              </span>
              <h1 className="text-2xl font-bold text-slate-900">
                Thẩm định Giấy phép lái xe (KYC)
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Khu vực dành cho Quản trị viên và Giảng viên đánh giá phê duyệt hồ sơ điều kiện thuê
              xe.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="button button-secondary text-sm"
              title="Làm mới danh sách"
            >
              🔄 {loading ? 'Đang tải…' : 'Làm mới'}
            </button>
            <Link href="/profile/kyc" className="button button-secondary text-sm">
              Trang KYC cá nhân →
            </Link>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            role="alert"
            className={`mb-6 rounded-lg border p-4 text-sm font-medium ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Metrics Cards */}
        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400">Tổng số hồ sơ</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{counts.all}</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-amber-700">
              Chờ duyệt (PENDING)
            </div>
            <div className="mt-1 text-2xl font-bold text-amber-800">{counts.pending}</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-emerald-700">
              Đã duyệt (VERIFIED)
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-800">{counts.verified}</div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-rose-700">Từ chối (REJECTED)</div>
            <div className="mt-1 text-2xl font-bold text-rose-800">{counts.rejected}</div>
          </div>
        </div>

        {/* Filter Tabs & Search */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-sm">
            {(
              [
                ['ALL', `Tất cả (${counts.all})`],
                ['PENDING', `Chờ duyệt (${counts.pending})`],
                ['VERIFIED', `Đã duyệt (${counts.verified})`],
                ['REJECTED', `Từ chối (${counts.rejected})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterStatus(key)}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  filterStatus === key
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-72">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên, email, số GPLX…"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Đang tải danh sách hồ sơ…
            </div>
          ) : filteredLicenses.length === 0 ? (
            <div className="py-16 text-center">
              <div className="text-4xl">📭</div>
              <p className="mt-2 text-base font-semibold text-slate-800">
                Không tìm thấy hồ sơ nào
              </p>
              <p className="text-sm text-slate-500">
                {searchQuery || filterStatus !== 'ALL'
                  ? 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.'
                  : 'Chưa có người dùng nào nộp hồ sơ Giấy phép lái xe.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">
                      Khách hàng
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Thông tin bằng lái
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Hạng / Hạn dùng
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Trạng thái
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-right">
                      Thao tác thẩm định
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredLicenses.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">{item.fullName}</div>
                        <div className="text-xs text-slate-500">{item.userEmail}</div>
                        <div className="text-xs text-slate-400 font-mono">{item.userPhone}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-mono font-medium text-slate-800">
                          {item.licenseNumber}
                        </div>
                        <div className="text-xs text-slate-400">
                          Sinh: {new Date(item.dateOfBirth).toLocaleDateString('vi-VN')}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-block rounded bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">
                          {item.licenseClass}
                        </span>
                        <div className="mt-1 text-xs text-slate-500">
                          Hạn: {new Date(item.expiryDate).toLocaleDateString('vi-VN')}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            item.status === 'VERIFIED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {item.status === 'VERIFIED'
                            ? '● ĐÃ DUYỆT'
                            : item.status === 'PENDING'
                              ? '● CHỜ DUYỆT'
                              : '● TỪ CHỐI'}
                        </span>
                        {item.status === 'REJECTED' && item.rejectionReason && (
                          <div
                            className="mt-1 max-w-xs text-xs text-rose-600 truncate"
                            title={item.rejectionReason}
                          >
                            Lý do: {item.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {item.status !== 'VERIFIED' && (
                            <button
                              type="button"
                              disabled={actionLoadingId === item.userId}
                              onClick={() => handleApprove(item)}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
                            >
                              {actionLoadingId === item.userId ? 'Đang xử lý…' : '✔ Duyệt'}
                            </button>
                          )}
                          {item.status !== 'REJECTED' && (
                            <button
                              type="button"
                              disabled={actionLoadingId === item.userId}
                              onClick={() => setRejectingItem(item)}
                              className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 transition"
                            >
                              ✖ Từ chối
                            </button>
                          )}
                          {item.status === 'VERIFIED' && (
                            <span className="text-xs text-slate-400">Đã hoàn tất</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal nhập lý do từ chối */}
        {rejectingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <h3 className="text-lg font-bold text-slate-900">Từ chối hồ sơ GPLX</h3>
              <p className="mt-1 text-sm text-slate-500">
                Khách hàng: <strong>{rejectingItem.fullName}</strong> ({rejectingItem.licenseNumber}
                )
              </p>

              <div className="mt-4">
                <label className="block text-sm font-semibold text-slate-700">
                  Lý do từ chối (Gửi thông báo cho khách hàng)
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-brand-500 focus:outline-none"
                  placeholder="Nhập lý do từ chối…"
                />
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  className="button button-secondary text-sm"
                  onClick={() => setRejectingItem(null)}
                  disabled={actionLoadingId === rejectingItem.userId}
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  onClick={handleConfirmReject}
                  disabled={actionLoadingId === rejectingItem.userId || !rejectReason.trim()}
                >
                  {actionLoadingId === rejectingItem.userId ? 'Đang gửi…' : 'Xác nhận từ chối'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
