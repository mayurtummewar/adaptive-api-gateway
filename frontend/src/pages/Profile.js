import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { HiOutlineUser, HiOutlineTruck } from 'react-icons/hi';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getOrdersRequest } from '../api';

function ProfileForm() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: user.name || '',
    phone: user.phone || '',
    address: user.address || '',
    city: user.city || '',
    zip: user.zip || '',
    country: user.country || '',
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name is required');
    if (form.phone && !/^[+\d][\d\s()-]{6,}$/.test(form.phone.trim())) return toast.error('Enter a valid phone number');
    updateProfile({ ...form, name: form.name.trim() });
    toast.success('Profile saved');
  };

  return (
    <form onSubmit={handleSave} className="card p-6 space-y-4">
      <h2 className="text-lg font-display font-bold text-ink">Personal Details</h2>
      <div>
        <label className="block text-sm font-semibold text-ink mb-1.5">Name *</label>
        <input value={form.name} onChange={set('name')} className="input-field" placeholder="Your full name" />
      </div>
      <div>
        <label className="block text-sm font-semibold text-ink mb-1.5">Email</label>
        <input value={user.email} disabled className="input-field bg-gray-50 text-gray-400 cursor-not-allowed" />
      </div>
      <div>
        <label className="block text-sm font-semibold text-ink mb-1.5">Phone</label>
        <input value={form.phone} onChange={set('phone')} className="input-field" placeholder="+91 98765 43210" />
      </div>
      <div>
        <label className="block text-sm font-semibold text-ink mb-1.5">Address</label>
        <input value={form.address} onChange={set('address')} className="input-field" placeholder="House no., street, area" />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <label className="block text-sm font-semibold text-ink mb-1.5">City</label>
          <input value={form.city} onChange={set('city')} className="input-field" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-ink mb-1.5">ZIP / PIN</label>
          <input value={form.zip} onChange={set('zip')} className="input-field" />
        </div>
      </div>
      <div>
        <label className="block text-sm font-semibold text-ink mb-1.5">Country</label>
        <input value={form.country} onChange={set('country')} className="input-field" />
      </div>
      <button type="submit" className="btn-primary w-full justify-center py-3">Save</button>
    </form>
  );
}

function Orders() {
  const { token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getOrdersRequest(token)
      .then(data => { if (!cancelled) setOrders(data); })
      .catch(err => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [refreshKey, token]);

  if (loading) return <p className="card p-10 text-center text-gray-400">Loading orders...</p>;

  if (error) return (
    <div className="card p-10 text-center">
      <h2 className="text-lg font-display font-bold text-ink mb-2">Could not load orders</h2>
      <p className="text-gray-400 text-sm mb-5">{error}</p>
      <button onClick={() => setRefreshKey(key => key + 1)} className="btn-primary">Try Again</button>
    </div>
  );

  if (orders.length === 0) return (
    <div className="card p-10 text-center">
      <div className="text-5xl mb-3">📦</div>
      <h2 className="text-lg font-display font-bold text-ink mb-1">No orders yet</h2>
      <p className="text-gray-400 text-sm mb-5">Orders you create will appear here with their current status.</p>
      <Link to="/products" className="btn-primary">Browse Products</Link>
    </div>
  );

  return (
    <div className="space-y-5">
      {orders.map(order => (
          <div key={order.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4 pb-4 border-b border-gray-100">
              <div>
                <p className="text-xs text-gray-400">Order</p>
                <p className="font-bold text-ink">{order.id}</p>
                <p className="text-xs text-gray-400 mt-0.5">{new Date(order.created_at).toLocaleString()}</p>
              </div>
              <div className="text-right">
                <span className="badge bg-primary-50 text-primary-600">
                  {order.status.replace(/_/g, ' ')}
                </span>
                <p className="font-bold text-ink mt-1">${Number(order.total).toFixed(2)}</p>
              </div>
            </div>

            <div className="space-y-2">
              {order.items.map((item, index) => (
                <div key={`${item.product_id}-${index}`} className="flex gap-3 items-center">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">{item.product_name}</p>
                    <p className="text-xs text-gray-400">Qty {item.quantity}</p>
                  </div>
                  <p className="text-sm font-medium text-ink">
                    ${(Number(item.unit_price) * item.quantity).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
          </div>
      ))}
    </div>
  );
}

export default function Profile() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'orders' ? 'orders' : 'profile';

  const tabs = [
    { id: 'profile', label: 'My Profile', icon: HiOutlineUser },
    { id: 'orders', label: 'My Orders', icon: HiOutlineTruck },
  ];

  return (
    <div className="min-h-screen pt-20 bg-gray-50/50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 bg-primary-500 rounded-full flex items-center justify-center">
            <span className="text-white text-xl font-bold">{user.name[0].toUpperCase()}</span>
          </div>
          <div>
            <h1 className="section-title">{user.name}</h1>
            <p className="text-sm text-gray-400">{user.email}</p>
          </div>
        </div>

        <div className="flex gap-2 mb-6">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setParams(t.id === 'profile' ? {} : { tab: t.id })}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors
                ${tab === t.id ? 'bg-primary-50 text-primary-600' : 'text-gray-500 hover:bg-gray-100'}`}>
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>

        {tab === 'profile' ? <ProfileForm /> : <Orders />}
      </div>
    </div>
  );
}
