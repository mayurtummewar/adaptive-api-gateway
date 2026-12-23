import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { HiSearch, HiTruck } from 'react-icons/hi';
import { trackOrderRequest } from '../api';

const statusLabel = (status) => status.replace(/_/g, ' ').replace(/^./, letter => letter.toUpperCase());

export default function TrackOrder() {
  const [orderId, setOrderId] = useState('');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const search = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      setOrder(await trackOrderRequest(orderId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-16 bg-gray-50/50">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary-600 transition-colors">← <span>TechMart home</span></Link>
        <div className="text-center mt-8 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto mb-4"><HiTruck className="w-7 h-7" /></div>
          <p className="text-sm text-primary-600 font-semibold uppercase tracking-wide mb-2">Order support</p>
          <h1 className="section-title mb-3">Track your order</h1>
          <p className="text-gray-500">Enter the order ID from your confirmation. You don’t need to sign in.</p>
        </div>

        <form onSubmit={search} className="card p-5 sm:p-6">
          <label htmlFor="tracking-order-id" className="block text-sm font-semibold text-ink mb-2">Order ID</label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input id="tracking-order-id" className="input-field flex-1" value={orderId} onChange={e => setOrderId(e.target.value)} placeholder="Paste your order ID" required />
            <button className="btn-primary justify-center" type="submit" disabled={loading}><HiSearch className="w-4 h-4" />{loading ? 'Searching...' : 'Track Order'}</button>
          </div>
          {error && <p role="alert" className="text-sm text-red-600 mt-3">{error}</p>}
        </form>

        {order && (
          <section className="card p-5 sm:p-6 mt-5" aria-live="polite">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <p className="text-xs text-gray-400 mb-1">Order</p>
                <p className="font-bold text-ink break-all">{order.id}</p>
                <p className="text-xs text-gray-400 mt-1">Placed {new Date(order.created_at).toLocaleString()}</p>
              </div>
              <span className="badge bg-primary-50 text-primary-600">{statusLabel(order.status)}</span>
            </div>
            <h2 className="font-display font-bold text-ink mt-5 mb-3">Order progress</h2>
            <ol className="space-y-3">
              {(order.status_history?.length ? order.status_history : [{ status: order.status, at: order.created_at }]).map((event, index) => (
                <li key={`${event.status}-${event.at}`} className="flex items-center justify-between gap-3 text-sm">
                  <span className={`font-medium ${index === (order.status_history?.length || 1) - 1 ? 'text-primary-600' : 'text-gray-600'}`}>{statusLabel(event.status)}</span>
                  <time className="text-xs text-gray-400">{new Date(event.at).toLocaleString()}</time>
                </li>
              ))}
            </ol>
            <div className="border-t border-gray-100 mt-5 pt-4">
              <h2 className="font-display font-bold text-ink mb-3">Items</h2>
              {order.items.map((item, index) => (
                <div key={`${item.product_id}-${index}`} className="flex justify-between gap-3 text-sm py-1">
                  <span className="text-gray-600">{item.product_name} <span className="text-gray-400">× {item.quantity}</span></span>
                  <span className="font-semibold text-ink">${(Number(item.unit_price) * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-gray-100 mt-3 pt-4 flex justify-between font-bold text-ink"><span>Total</span><span>${Number(order.total).toFixed(2)}</span></div>
          </section>
        )}
      </div>
    </div>
  );
}
