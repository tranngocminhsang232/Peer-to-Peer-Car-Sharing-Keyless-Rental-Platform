/** Canonical local checkout URL only: never trust a redirect URL from query/storage. */
export function checkoutContinuation(value: string | null): string | null {
  if (!value || !value.startsWith('/checkout?') || value.length > 2048) return null;
  try {
    const url = new URL(value, 'https://carshare.invalid');
    if (url.origin !== 'https://carshare.invalid' || url.pathname !== '/checkout' || url.hash)
      return null;
    const params = url.searchParams;
    const vehicleId = params.get('vehicleId');
    const startAt = params.get('startAt');
    const endAt = params.get('endAt');
    const insurance = params.get('insurance') || 'BASIC';
    const voucher = params.get('voucher');
    if (
      !vehicleId ||
      !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(vehicleId) ||
      !startAt ||
      !endAt ||
      !Number.isFinite(Date.parse(startAt)) ||
      !Number.isFinite(Date.parse(endAt)) ||
      Date.parse(endAt) <= Date.parse(startAt) ||
      !['BASIC', 'STANDARD', 'PREMIUM'].includes(insurance) ||
      (voucher !== null && !/^[A-Za-z0-9_-]{1,64}$/.test(voucher))
    )
      return null;
    const query = new URLSearchParams({
      vehicleId,
      startAt: new Date(startAt).toISOString(),
      endAt: new Date(endAt).toISOString(),
      insurance,
    });
    if (voucher) query.set('voucher', voucher);
    return `/checkout?${query}`;
  } catch {
    return null;
  }
}

export function kycContinuation(checkout: string): string {
  const safe = checkoutContinuation(checkout);
  return safe ? `/profile/kyc?${new URLSearchParams({ returnTo: safe })}` : '/profile/kyc';
}
