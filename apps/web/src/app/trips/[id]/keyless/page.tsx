'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '../../../../lib/auth-context';
import { triggerKeylessOperationApi, fetchCsrfToken } from '../../../../lib/api';

export default function KeylessSimulatorPage({ params }: { params?: { id?: string } }) {
  const routerParams = useParams();
  const id = (routerParams?.id as string) || (params as any)?.id || '';
  const { csrfToken } = useAuth();

  const [doorLocked, setDoorLocked] = useState(true);
  const [operating, setOperating] = useState(false);
  const [telemetryMsg, setTelemetryMsg] = useState(
    'Xe đang ở trạng thái khóa an toàn. Sẵn sàng nhận lệnh.',
  );
  const [actionHistory, setActionHistory] = useState<string[]>([
    'Hệ thống IoT Simulator đã kết nối thành công với bộ điều khiển xe.',
  ]);

  const handleKeylessAction = async (action: 'LOCK' | 'UNLOCK') => {
    setOperating(true);
    try {
      const token = csrfToken || (await fetchCsrfToken().catch(() => ''));
      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `keyless-${Date.now()}`;

      await triggerKeylessOperationApi(
        id,
        {
          action,
          simulateResult: 'SUCCESS',
        },
        idempotencyKey,
        token,
      );

      setDoorLocked(action === 'LOCK');
      const timeStr = new Date().toLocaleTimeString('vi-VN');
      const log = `${timeStr} - Gửi lệnh ${action === 'LOCK' ? 'KHÓA CỬA' : 'MỞ KHÓA CỬA'} thành công (IoT Simulator: 200 OK)`;
      setTelemetryMsg(
        action === 'LOCK'
          ? 'Xe đã được khóa cửa an toàn.'
          : 'Xe đã mở khóa cửa. Bạn có thể mở cửa xe.',
      );
      setActionHistory((prev) => [log, ...prev]);
    } catch (err: any) {
      setTelemetryMsg(err?.message || 'Lỗi gửi lệnh điều khiển xe từ xa.');
    } finally {
      setOperating(false);
    }
  };

  return (
    <main className="site-container py-8 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href={`/trips/${id}`} className="text-xs text-blue-600 hover:underline">
          ← Quay lại chi tiết chuyến đi
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">
          Bảng điều khiển xe từ xa (Keyless Simulator)
        </h1>
        <p className="text-sm text-slate-500">
          Mở và khóa cửa xe qua ứng dụng không cần chìa khóa vật lý.
        </p>
      </div>

      {/* Simulator Device UI */}
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-lg text-center mb-8">
        <div className="inline-flex h-28 w-28 items-center justify-center rounded-full bg-slate-100 border-4 border-slate-200 text-5xl mb-4">
          {doorLocked ? '🔒' : '🔓'}
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Trạng thái xe: {doorLocked ? 'Đang Khóa' : 'Đang Mở Khóa'}
        </h2>
        <p className="text-xs text-slate-500 mt-1">{telemetryMsg}</p>

        <div className="grid grid-cols-2 gap-4 mt-8">
          <button
            onClick={() => handleKeylessAction('UNLOCK')}
            disabled={operating || !doorLocked}
            className="rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-40 transition-all flex items-center justify-center gap-2"
          >
            <span>🔓</span> Mở khóa xe
          </button>
          <button
            onClick={() => handleKeylessAction('LOCK')}
            disabled={operating || doorLocked}
            className="rounded-2xl bg-rose-600 py-3.5 text-sm font-bold text-white shadow-md hover:bg-rose-700 disabled:opacity-40 transition-all flex items-center justify-center gap-2"
          >
            <span>🔒</span> Khóa cửa xe
          </button>
        </div>
      </div>

      {/* Telemetry Log */}
      <div className="rounded-2xl border border-slate-200 bg-slate-900 text-slate-200 p-5 font-mono text-xs shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
          <span className="font-bold text-slate-400">Nhật ký telemetry IoT Simulator</span>
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
        </div>
        <div className="space-y-1.5 max-h-40 overflow-y-auto">
          {actionHistory.map((item, idx) => (
            <p key={idx} className="text-[11px] leading-relaxed text-slate-300">
              &gt; {item}
            </p>
          ))}
        </div>
      </div>
    </main>
  );
}
