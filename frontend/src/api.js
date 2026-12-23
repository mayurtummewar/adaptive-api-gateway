// Thin client for the backend, reached through the APISIX gateway under /api.
// In development, package.json's "proxy" forwards /api to the gateway.

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 = no response from the server at all
  }
}

// FastAPI sends {detail: "text"} for HTTP errors and {detail: [{msg, ...}]} for
// validation errors. The gateway can also answer 403/429/503 with its own body.
function messageFor(status, data) {
  if (status === 429) return 'Too many requests. Please wait a minute and try again.';
  if (status === 403) return 'This request was blocked by the security gateway.';
  if (status === 503) return 'The service is temporarily unavailable. Please try again shortly.';
  const detail = data && data.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail[0] && detail[0].msg) {
    return detail[0].msg.replace(/^Value error, /, '');
  }
  return `Something went wrong (HTTP ${status}).`;
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON body (e.g. a gateway error page); handled by status below.
  }
  if (!response.ok) throw new ApiError(messageFor(response.status, data), response.status);
  return data;
}

export const signupRequest = (fullName, email, password) =>
  request('/auth/signup', { method: 'POST', body: { full_name: fullName, email, password } });

export const loginRequest = (email, password) =>
  request('/auth/login', { method: 'POST', body: { email, password } });

export const meRequest = (token) => request('/auth/me', { token });

export const updateProfileRequest = (profile, token) =>
  request('/auth/me', { method: 'PATCH', body: profile, token });

export const normalizeProduct = (product) => ({
  ...product,
  price: Number(product.price),
  image: product.image_url,
  stock: product.stock_quantity,
  originalPrice: null,
  rating: null,
  reviews: null,
  badge: null,
  specs: {},
  colors: [],
});

export const getProductsRequest = async (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, value);
    }
  });
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  const result = await request(`/products${suffix}`);
  return { ...result, items: result.items.map(normalizeProduct) };
};

export const getProductRequest = async (productId) =>
  normalizeProduct(await request(`/products/${productId}`));

export const getProductFacetsRequest = () => request('/products/facets');

const normalizeCart = (cart) => ({
  items: cart.items.map(({ product, quantity }) => ({
    ...normalizeProduct(product),
    key: product.id,
    qty: quantity,
  })),
  total: Number(cart.total),
});

export const getCartRequest = async (token) =>
  normalizeCart(await request('/cart', { token }));

export const addCartItemRequest = async (productId, quantity, token) =>
  normalizeCart(await request('/cart/items', {
    method: 'POST',
    body: { product_id: productId, quantity },
    token,
  }));

export const updateCartItemRequest = async (productId, quantity, token) =>
  normalizeCart(await request(`/cart/items/${productId}`, {
    method: 'PATCH',
    body: { quantity },
    token,
  }));

export const removeCartItemRequest = async (productId, token) =>
  normalizeCart(await request(`/cart/items/${productId}`, { method: 'DELETE', token }));

export const createOrderRequest = (token, checkout) =>
  request('/orders', { method: 'POST', token, body: checkout });

export const getOrdersRequest = (token) =>
  request('/orders', { token });

export const trackOrderRequest = (orderId) =>
  request(`/orders/track/${encodeURIComponent(orderId.trim())}`);
