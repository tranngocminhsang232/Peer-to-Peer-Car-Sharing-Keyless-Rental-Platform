'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../lib/auth-context';

interface PendingKycItem {
  id: string;
  fullName: string;
  licenseNumber: string;
  licenseClass: string;
  expiryDate: string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export default function AdminKycPage() {
  const { user, isLoading } = useAuth();
  const isAdmin = Boolean(
    user &&
      (user.email.toLowerCase().includes('admin') ||
        user.name?.toLowerCase().includes('quản trị') ||
        (user as any).role === 'ADMIN' ||
        (user as any).capabilities?.includes('ADMIN'))
  );

  const [items, setItems] = useState<PendingKycItem[]>([
    {
      id: 'k-1',
      fullName: 'NGUYEN VAN THUE',
      licenseNumber: '079198000123',
      licenseClass: 'B2',
      expiryDate: '2030-10-20',
      status: 'PENDING',
    },
    {
      id: 'k-2',
      fullName: 'TRAN THI LAI',
      licenseNumber: '079199000456',
      licenseClass: 'B1',
      expiryDate: '2028-05-12',
      status: 'PENDING',
    },
  ]);

  const handleVerify = (id: string, action: 'VERIFIED' | 'REJECTED') => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, status: action } : item)));
  };

  if (isLoading) {
    return (
      <main className="site-container py-16 max-w-4xl mx-auto text-center">
        <p className="text-sm text-slate-500">Đang xác thực quyền quản trị viên...</p>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="site-container py-16 max-w-md mx-auto text-center">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-8 shadow-sm">
          <span className="text-4xl">🛡️</span>
          <h1 className="text-xl font-bold text-slate-900 mt-3">Yêu cầu quyền Quản trị viên</h1>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            Khu vực này chỉ dành cho tài khoản Quản trị viên (Admin). Vui lòng đăng nhập bằng tài khoản quản trị để truy cập.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              ← Về trang chủ
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="site-container py-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản trị phê duyệt KYC Bằng lái</h1>
          <p className="text-sm text-slate-500">
            Xem xét và phê duyệt tính hợp lệ của Giấy phép lái xe người thuê.
          </p>
        </div>
        <Link href="/" className="text-xs text-blue-600 hover:underline">
          ← Quay lại trang chủ
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">Họ và tên</th>
              <th className="px-4 py-3">Số GPLX</th>
              <th className="px-4 py-3">Hạng</th>
              <th className="px-4 py-3">Hạn dùng</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">{item.fullName}</td>
                <td className="px-4 py-3 font-mono text-xs">{item.licenseNumber}</td>
                <td className="px-4 py-3 font-medium">{item.licenseClass}</td>
                <td className="px-4 py-3 text-slate-600">{item.expiryDate}</td>
                <td className="px-4 py-3">
                  {item.status === 'PENDING' && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      Chờ duyệt
                    </span>
                  )}
                  {item.status === 'VERIFIED' && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      Đã duyệt
                    </span>
                  )}
                  {item.status === 'REJECTED' && (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                      Từ chối
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  {item.status === 'PENDING' && (
                    <>
                      <button
                        onClick={() => handleVerify(item.id, 'VERIFIED')}
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Duyệt
                      </button>
                      <button
                        onClick={() => handleVerify(item.id, 'REJECTED')}
                        className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-700"
                      >
                        Từ chối
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
