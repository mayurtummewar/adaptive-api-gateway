// Only allow return destinations within the storefront.
export function getReturnPath(from) {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.includes('\\')) return '/';
  const pathname = from.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (pathname === '/login' || pathname === '/register') return '/';
  return from;
}

export function locationPath(location) {
  return location.pathname + location.search + location.hash;
}
