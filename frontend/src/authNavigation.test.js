import { getReturnPath, locationPath } from './authNavigation';

test('preserves the storefront path, query and fragment', () => {
  const location = { pathname: '/products/7', search: '?color=blue', hash: '#details' };
  expect(getReturnPath(locationPath(location))).toBe('/products/7?color=blue#details');
});

test.each([null, 'https://example.com', '//example.com', '/\\example.com', '/login', '/register?x=1'])(
  'rejects unsafe or authentication destinations: %s',
  (path) => expect(getReturnPath(path)).toBe('/'),
);
