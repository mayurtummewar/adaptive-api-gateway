import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import Navbar from './components/layout/Navbar';
import ProductDetail from './pages/ProductDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import * as api from './api';

jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  getProductRequest: jest.fn(),
  getProductsRequest: jest.fn(),
  loginRequest: jest.fn(),
  signupRequest: jest.fn(),
  getCartRequest: jest.fn(),
}));

function LocationProbe() {
  const { pathname, search, hash } = useLocation();
  return <output>{pathname + search + hash}</output>;
}

let container;
let root;
const click = async (element) => {
  await act(async () => { element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })); });
};
const find = (selector, text) => [...container.querySelectorAll(selector)].find(el => el.textContent.includes(text));

beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  api.getProductRequest.mockResolvedValue({ id: 7, name: 'Bag', price: 10, stock: 5, category: 'Bags', specs: {}, colors: [] });
  api.getProductsRequest.mockResolvedValue({ items: [] });
  const session = { access_token: 'test-token', user: { id: 1, full_name: 'Test User', email: 'test@example.com' } };
  api.loginRequest.mockResolvedValue(session);
  api.signupRequest.mockResolvedValue(session);
  api.getCartRequest.mockResolvedValue({ items: [], total: 0 });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/products/7?color=blue#details']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider><CartProvider>
          <Navbar />
          <LocationProbe />
          <Routes>
            <Route path="/products/:id" element={<ProductDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Routes>
        </CartProvider></AuthProvider>
      </MemoryRouter>
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  localStorage.clear();
  jest.clearAllMocks();
});

test.each(['login', 'register'])('Buy Now returns to the product after %s', async (mode) => {
  await click(find('button', 'Buy Now'));
  const signIn = find('a', 'Sign In');
  expect(signIn.className).toContain('ring-4');
  await click(signIn);
  if (mode === 'register') await click(find('a', 'Create one free'));
  if (mode === 'register') {
    for (const name of ['password', 'confirm']) {
      await act(async () => {
        Simulate.change(container.querySelector(`input[name="${name}"]`), { target: { name, value: 'password123' } });
      });
    }
  }
  const form = container.querySelector('form button[type="submit"]')?.closest('form');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(container.querySelector('output').textContent).toBe('/products/7?color=blue#details');
  expect(mode === 'login' ? api.loginRequest : api.signupRequest).toHaveBeenCalled();
});

test('the sign-in highlight clears after one second', async () => {
  await click(find('button', 'Buy Now'));
  expect(find('a', 'Sign In').className).toContain('ring-4');
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 1100)); });
  expect(find('a', 'Sign In').className).not.toContain('ring-4');
});
