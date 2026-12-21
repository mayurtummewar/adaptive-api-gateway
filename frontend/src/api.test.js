import {
  addCartItemRequest,
  createOrderRequest,
  getProductsRequest,
} from './api';

const jsonResponse = (data) => ({
  ok: true,
  json: async () => data,
});

beforeEach(() => {
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.resetAllMocks();
});

test('loads and adapts products from the catalog API', async () => {
  global.fetch.mockResolvedValue(jsonResponse([{
    id: 7,
    name: 'Canvas Bag',
    brand: 'Gateway',
    description: 'Everyday bag',
    price: '899.00',
    category: 'Bags',
    image_url: 'https://example.com/bag.jpg',
    stock_quantity: 12,
  }]));

  await expect(getProductsRequest()).resolves.toEqual([expect.objectContaining({
    id: 7,
    price: 899,
    image: 'https://example.com/bag.jpg',
    stock: 12,
  })]);
  expect(global.fetch).toHaveBeenCalledWith('/api/products', expect.objectContaining({
    method: 'GET',
  }));
});

test('adds cart items through the authenticated cart API', async () => {
  global.fetch.mockResolvedValue(jsonResponse({
    items: [{
      product: {
        id: 7,
        name: 'Canvas Bag',
        brand: 'Gateway',
        description: 'Everyday bag',
        price: '899.00',
        category: 'Bags',
        image_url: null,
        stock_quantity: 12,
      },
      quantity: 2,
    }],
    total: '1798.00',
  }));

  const cart = await addCartItemRequest(7, 2, 'session-token');

  expect(global.fetch).toHaveBeenCalledWith('/api/cart/items', expect.objectContaining({
    method: 'POST',
    headers: expect.objectContaining({ Authorization: 'Bearer session-token' }),
    body: JSON.stringify({ product_id: 7, quantity: 2 }),
  }));
  expect(cart.items[0]).toEqual(expect.objectContaining({ id: 7, key: 7, qty: 2 }));
  expect(cart.total).toBe(1798);
});

test('creates an order without sending unsupported checkout fields', async () => {
  const order = { id: 'order-id', total: '1798.00', status: 'created' };
  global.fetch.mockResolvedValue(jsonResponse(order));

  await expect(createOrderRequest('session-token')).resolves.toEqual(order);
  expect(global.fetch).toHaveBeenCalledWith('/api/orders', expect.objectContaining({
    method: 'POST',
    headers: expect.objectContaining({ Authorization: 'Bearer session-token' }),
    body: undefined,
  }));
});
