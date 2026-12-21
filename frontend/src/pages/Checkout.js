import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { HiCheckCircle } from 'react-icons/hi';
import toast from 'react-hot-toast';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { createOrderRequest } from '../api';

export default function Checkout() {
  const { items, total, clearCart, loading: cartLoading, error: cartError } = useCart();
  const { token } = useAuth();
  const [order, setOrder] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePlaceOrder = async () => {
    setSubmitting(true);
    try {
      const createdOrder = await createOrderRequest(token);
      setOrder(createdOrder);
      clearCart();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (order) return (
    <div className="min-h-screen pt-20 flex items-center justify-center px-4">
      <div className="text-center max-w-md animate-fade-up">
        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <HiCheckCircle className="w-10 h-10 text-emerald-500" />
        </div>
        <h1 className="text-3xl font-display font-bold text-ink mb-3">Order Created</h1>
        <p className="text-gray-400 mb-2">Your order has been recorded.</p>
        <p className="text-sm text-gray-500 mb-6">
          Payment and shipping are not configured yet. Order ID: <strong className="text-ink">{order.id}</strong>
        </p>
        <div className="card p-4 mb-6 text-left">
          <p className="text-xs text-gray-400 mb-1">Order Total</p>
          <p className="text-2xl font-bold text-ink">${Number(order.total).toFixed(2)}</p>
          <p className="text-xs text-gray-400 mt-1">Status: {order.status}</p>
        </div>
        <div className="flex gap-3 justify-center">
          <Link to="/profile?tab=orders" className="btn-primary">View Orders</Link>
          <Link to="/" className="btn-secondary">Continue Shopping</Link>
        </div>
      </div>
    </div>
  );

  if (cartLoading) return (
    <div className="min-h-screen pt-28 text-center text-gray-400">Loading cart...</div>
  );

  if (cartError) return (
    <div className="min-h-screen pt-28 flex flex-col items-center justify-center px-4 text-center">
      <h2 className="section-title mb-2">Could not load your cart</h2>
      <p className="text-gray-400 mb-6">{cartError}</p>
      <Link to="/products" className="btn-primary">Browse Products</Link>
    </div>
  );

  if (items.length === 0) return (
    <div className="min-h-screen pt-28 flex flex-col items-center justify-center px-4 text-center">
      <div className="text-5xl mb-4">🛒</div>
      <h2 className="section-title mb-2">Your cart is empty</h2>
      <p className="text-gray-400 mb-6">Add items to your cart before checking out.</p>
      <Link to="/products" className="btn-primary">Browse Products</Link>
    </div>
  );

  return (
    <div className="min-h-screen pt-20 bg-gray-50/50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="section-title mb-8">Review Your Order</h1>
        <div className="card p-6">
          <div className="space-y-4 mb-6">
            {items.map(item => (
              <div key={item.key} className="flex gap-4 items-center border-b border-gray-100 pb-4 last:border-0">
                <div className="w-16 h-16 rounded-lg bg-gray-50 overflow-hidden flex-shrink-0">
                  {item.image && <img src={item.image} alt={item.name} className="w-full h-full object-cover" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-ink truncate">{item.name}</p>
                  <p className="text-sm text-gray-400">Qty: {item.qty}</p>
                </div>
                <p className="font-bold text-ink">${(item.price * item.qty).toFixed(2)}</p>
              </div>
            ))}
          </div>
          <div className="flex justify-between font-bold text-ink text-lg border-t border-gray-100 pt-4 mb-6">
            <span>Order Total</span><span>${total.toFixed(2)}</span>
          </div>
          <p className="text-sm text-gray-400 mb-5">
            Payment and shipping details will be added in a later MVP step. This action records an order without processing payment.
          </p>
          <button onClick={handlePlaceOrder} disabled={submitting}
            className="btn-primary w-full justify-center py-3.5 text-base disabled:opacity-60">
            {submitting ? 'Creating Order...' : 'Create Order'}
          </button>
        </div>
      </div>
    </div>
  );
}
