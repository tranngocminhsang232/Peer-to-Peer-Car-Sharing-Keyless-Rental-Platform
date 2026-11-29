'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../lib/auth-context';
import { useDialog } from '../lib/use-dialog';
import { startGoogleLogin } from '../lib/api';

const demos = [
  ['admin', 'Quản trị viên', 'Duyệt KYC'],
  ['renter1', 'Thuê 1', 'Khách thuê'],
  ['owner1', 'Chủ 1', 'Chủ xe'],
  ['owner2', 'Chủ 2', 'Chủ xe'],
] as const;

export function AuthModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setConfirm('');
      setError(null);
    }
  }, [isOpen]);
  useDialog(
    isOpen && mounted,
    () => {
      if (!loading) onClose();
    },
    'auth-modal-content',
  );
  const registering = mode === 'register';
  const perform = async (action: () => Promise<void>, redirectUrl?: string) => {
    setError(null);
    setLoading(true);
    try {
      await action();
      onClose();
      if (redirectUrl) {
        window.location.href = redirectUrl;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tiếp tục. Hãy thử lại.');
    } finally {
      setLoading(false);
    }
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (registering && password !== confirm) {
      setError('Mật khẩu xác nhận chưa khớp.');
      return;
    }
    void perform(() =>
      registering
        ? register({ name: name.trim(), phone, email: email.trim(), password })
        : login(email.trim(), password),
    );
  };
  const google = async () => {
    setError(null);
    setLoading(true);
    try {
      window.location.assign(await startGoogleLogin());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kết nối Google. Hãy thử lại.');
      setLoading(false);
    }
  };
  if (!isOpen || !mounted) return null;
  return createPortal(
    <div
      id="auth-modal-backdrop"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <div
        id="auth-modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        tabIndex={-1}
        className="dialog-surface w-full max-w-[460px] rounded-2xl bg-white"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-semibold">
              {registering ? 'Tạo tài khoản CarShare' : 'Đăng nhập tài khoản'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {registering
                ? 'Đăng ký để bắt đầu thuê hoặc cho thuê xe.'
                : 'Tiếp tục hành trình cùng CarShare.'}
            </p>
          </div>
          <button
            id="auth-modal-close-btn"
            type="button"
            aria-label="Đóng đăng nhập"
            disabled={loading}
            className="rounded-lg text-2xl text-slate-500 hover:bg-slate-100"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="p-6">
          <div
            className="mb-5 grid grid-cols-2 gap-2"
            role="group"
            aria-label="Phương thức tài khoản"
          >
            {(['login', 'register'] as const).map((value) => (
              <button
                id={`auth-tab-${value}`}
                type="button"
                key={value}
                aria-pressed={mode === value}
                disabled={loading}
                className={`button ${mode === value ? 'button-primary' : 'button-secondary'}`}
                onClick={() => {
                  setMode(value);
                  setPassword('');
                  setConfirm('');
                  setError(null);
                }}
              >
                {value === 'login' ? 'Đăng nhập' : 'Đăng ký'}
              </button>
            ))}
          </div>
          <button
            id="google-login-btn"
            type="button"
            onClick={google}
            disabled={loading}
            className="button button-secondary w-full"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48" className="shrink-0">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6C44.4 38.03 46.98 31.88 46.98 24.55Z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
              />
            </svg>
            Tiếp tục với Google
          </button>
          <p className="my-5 text-center text-sm text-slate-500">
            Hoặc {registering ? 'đăng ký' : 'đăng nhập'} bằng email
          </p>
          {error && (
            <div
              id="auth-error-alert"
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}
          <form onSubmit={submit} className="space-y-4" aria-busy={loading}>
            <fieldset disabled={loading} className="space-y-4">
              {registering && (
                <>
                  <label className="block text-sm font-semibold" htmlFor="auth-name-input">
                    Họ và tên
                    <input
                      id="auth-name-input"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="auth-field"
                    />
                  </label>
                  <label className="block text-sm font-semibold" htmlFor="auth-phone-input">
                    Số điện thoại
                    <input
                      id="auth-phone-input"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      required
                      pattern="[0-9]{9,15}"
                      title="Nhập từ 9 đến 15 chữ số"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="auth-field"
                    />
                  </label>
                </>
              )}
              <label className="block text-sm font-semibold" htmlFor="auth-email-input">
                Email
                <input
                  id="auth-email-input"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@tenmien.vn"
                  className="auth-field"
                />
              </label>
              <label className="block text-sm font-semibold" htmlFor="auth-password-input">
                Mật khẩu
                <input
                  id="auth-password-input"
                  type="password"
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  required
                  minLength={registering ? 12 : undefined}
                  maxLength={registering ? 128 : undefined}
                  aria-describedby={registering ? 'register-password-help' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="auth-field"
                />
              </label>
              {registering && (
                <>
                  <p id="register-password-help" className="text-sm text-slate-500">
                    Dùng từ 12 đến 128 ký tự.
                  </p>
                  <label className="block text-sm font-semibold" htmlFor="auth-confirm-input">
                    Xác nhận mật khẩu
                    <input
                      id="auth-confirm-input"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      className="auth-field"
                    />
                  </label>
                </>
              )}
              <button id="auth-submit-btn" type="submit" className="button button-primary w-full">
                {loading ? 'Đang xử lý…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}
              </button>
            </fieldset>
          </form>
          {!registering && (
            <details open className="mt-5 border-t border-slate-200 pt-4">
              <summary className="min-h-11 cursor-pointer text-sm text-slate-500">
                Tài khoản demo dành cho kiểm thử
              </summary>
              <div className="mt-2 space-y-2">
                {demos.map(([id, label, badge]) => (
                  <button
                    id={`quick-login-${id}`}
                    key={id}
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      void perform(
                        () => login(`${id}@carsharing.local`, 'DemoPassword123!'),
                        id === 'admin' ? '/admin/kyc' : undefined,
                      )
                    }
                    className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border p-3 text-left text-sm transition-colors ${
                      id === 'admin'
                        ? 'border-amber-300 bg-amber-50/70 hover:bg-amber-100/80 shadow-xs'
                        : 'border-slate-200 hover:bg-brand-50'
                    }`}
                  >
                    <span>
                      <strong className={id === 'admin' ? 'text-amber-950 font-bold' : ''}>
                        {id === 'admin' ? '🛡️ ' : ''}
                        {label}
                      </strong>
                      <span className="block break-all text-slate-500">{id}@carsharing.local</span>
                    </span>
                    <span
                      className={
                        id === 'admin'
                          ? 'rounded-full bg-amber-200/80 px-2.5 py-0.5 text-xs font-semibold text-amber-900'
                          : 'text-brand-700 font-medium'
                      }
                    >
                      {badge}
                    </span>
                  </button>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
