'use client';
import { useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { formatDateTime, parseDateTimeInput } from '../lib/format-date';
import { DateTimeSegmentInput } from './DateTimeSegmentInput';
type Block = { id: string; startAt: string; endAt: string; reason?: string };
export function OwnerCalendar({ vehicleId }: { vehicleId: string }) {
  const { user, csrfToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const base = '/api/v1/owner/vehicles/' + vehicleId + '/calendar-blocks';
  async function call(path = '', method = 'GET', body?: object) {
    const response = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || 'Không thể cập nhật lịch bận.');
    return result.data;
  }
  async function refresh() {
    setBlocks(await call());
  }
  async function toggle() {
    setError('');
    setBusy(true);
    try {
      await refresh();
      setOpen(!open);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi tải lịch');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3">
      <button
        type="button"
        className="button button-secondary w-full"
        disabled={busy}
        onClick={toggle}
      >
        Quản lý lịch bận
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {open && (
        <div className="mt-3 space-y-3">
          {blocks.length === 0 && <p>Chưa có lịch bận.</p>}
          {blocks.map((b) => (
            <div key={b.id} className="rounded-lg border p-2 text-sm">
              <p>
                {formatDateTime(b.startAt)} – {formatDateTime(b.endAt)}
              </p>
              <p>{b.reason}</p>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError('');
                  try {
                    await call('/' + b.id, 'DELETE');
                    await refresh();
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Lỗi gỡ lịch');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="underline"
              >
                Gỡ lịch bận
              </button>
            </div>
          ))}
          {user?.kycStatus === 'VERIFIED' && (
            <form
              className="space-y-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const data = new FormData(form);
                const parsedStart = parseDateTimeInput(String(data.get('start') || '')) || startAt;
                const parsedEnd = parseDateTimeInput(String(data.get('end') || '')) || endAt;
                if (!parsedStart || !parsedEnd) {
                  setError('Vui lòng nhập thời gian đúng định dạng dd/mm/yyyy HH:mm.');
                  return;
                }
                setBusy(true);
                setError('');
                try {
                  await call('', 'POST', {
                    startAt: new Date(parsedStart).toISOString(),
                    endAt: new Date(parsedEnd).toISOString(),
                    reason: data.get('reason'),
                  });
                  await refresh();
                  setStartAt('');
                  setEndAt('');
                  form.reset();
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Lỗi chặn lịch');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="block">
                Bắt đầu
                <DateTimeSegmentInput
                  name="start"
                  required
                  value={startAt}
                  onChange={setStartAt}
                  calendarAriaLabel="Mở lịch chọn thời gian bắt đầu"
                />
              </label>
              <label className="block">
                Kết thúc
                <DateTimeSegmentInput
                  name="end"
                  required
                  min={startAt}
                  value={endAt}
                  onChange={setEndAt}
                  calendarAriaLabel="Mở lịch chọn thời gian kết thúc"
                />
              </label>
              <label className="block">
                Lý do
                <input className="input w-full" name="reason" maxLength={500} />
              </label>
              <button className="button button-primary" disabled={busy} type="submit">
                Chặn lịch
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
