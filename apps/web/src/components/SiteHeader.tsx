'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../lib/auth-context';
import { UserNav } from './UserNav';

const ownerLinks = [
  ['/owner', 'Tổng quan'],
  ['/owner/requests', 'Yêu cầu thuê'],
  ['/owner/vehicles', 'Xe của tôi'],
  ['/owner/vehicles/new', 'Đăng xe'],
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const { user } = useAuth();
  const owner = pathname.startsWith('/owner');
  const isAdmin = Boolean(
    user &&
      (user.email.toLowerCase().includes('admin') ||
        user.name?.toLowerCase().includes('quản trị') ||
        (user as any).role === 'ADMIN' ||
        (user as any).capabilities?.includes('ADMIN'))
  );
  return (
    <>
      <a href="#main-content" className="skip-link">
        Đến nội dung chính
      </a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" className="brand" aria-label="CarShare — Trang chủ">
            <svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
              <path
                d="M6 18 9 9h14l3 9M5 18h22v7H5zM9 25v3m14-3v3M9 21h3m8 0h3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>
              CarShare<span className="brand-dot">.</span>
            </span>
          </Link>
          <nav aria-label="Điều hướng chính" className="primary-nav">
            <Link
              href="/"
              aria-current={
                pathname === '/' || pathname.startsWith('/vehicles/') ? 'page' : undefined
              }
            >
              Tìm xe
            </Link>
            <Link
              href="/trips"
              aria-current={
                pathname.startsWith('/trips') || pathname.startsWith('/bookings') || pathname === '/checkout' ? 'page' : undefined
              }
            >
              Chuyến đi
            </Link>
            <Link href="/owner" aria-current={owner ? 'page' : undefined}>
              Chủ xe
            </Link>
            {isAdmin && (
              <Link href="/admin/kyc" aria-current={pathname.startsWith('/admin') ? 'page' : undefined}>
                Quản trị
              </Link>
            )}
          </nav>
          <UserNav />
        </div>
      </header>
      {owner && (
        <nav className="owner-nav" aria-label="Quản lý cho thuê">
          <div className="site-container">
            {ownerLinks.map(([href, label]) => (
              <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
                {label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
