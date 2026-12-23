import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HiCheckCircle, HiLockClosed, HiTruck } from 'react-icons/hi';
import toast from 'react-hot-toast';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { createOrderRequest, meRequest } from '../api';

const initialShipping = {
  shipping_name: '',
  shipping_phone: '',
  shipping_address: '',
  shipping_address_extra: '',
  shipping_city: '',
  shipping_region: '',
  shipping_postal_code: '',
  shipping_country: 'United States',
  payment_method: 'cash_on_delivery',
};

export default function Checkout() {
  const { items, total, clearCart, loading: cartLoading, error: cartError } = useCart();
  const { token, user } = useAuth();
  const [order, setOrder] = useState(null);
  const [profile, setProfile] = useState(user);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [shipping, setShipping] = useState(() => ({
    ...initialShipping,
    shipping_name: user?.name || '',
    shipping_phone: user?.phone || '',
    shipping_address: user?.address || '',
    shipping_address_extra: user?.apartment || '',
    shipping_city: user?.city || '',
    shipping_region: user?.region || '',
    shipping_postal_code: user?.zip || '',
    shipping_country: user?.country || 'United States',
  }));
  const [cardDetails, setCardDetails] = useState({ cardholder: '', cardNumber: '', cvv: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (order) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [order]);

  useEffect(() => {
    let cancelled = false;
    meRequest(token)
      .then(saved => {
        if (cancelled) return;
        const nextProfile = {
          name: saved.full_name,
          phone: saved.phone || '',
          address: saved.address || '',
          apartment: saved.apartment || '',
          city: saved.city || '',
          region: saved.region || '',
          zip: saved.postal_code || '',
          country: saved.country || '',
        };
        setProfile(nextProfile);
        setShipping(current => ({
          ...current,
          shipping_name: nextProfile.name,
          shipping_phone: nextProfile.phone,
          shipping_address: nextProfile.address,
          shipping_address_extra: nextProfile.apartment,
          shipping_city: nextProfile.city,
          shipping_region: nextProfile.region,
          shipping_postal_code: nextProfile.zip,
          shipping_country: nextProfile.country,
        }));
      })
      .catch(err => {
        if (!cancelled) toast.error(`Could not load your saved personal details: ${err.message}`);
      })
      .finally(() => { if (!cancelled) setProfileLoaded(true); });
    return () => { cancelled = true; };
  }, [token]);

  const updateShipping = (event) => {
    const { name, value } = event.target;
    if (name === 'payment_method' && value !== 'card') {
      setCardDetails({ cardholder: '', cardNumber: '', cvv: '' });
    }
    setShipping(current => ({ ...current, [name]: value }));
  };

  const handlePlaceOrder = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const createdOrder = await createOrderRequest(token, {
        ...shipping,
        shipping_address_extra: shipping.shipping_address_extra || null,
      });
      const savedAddressConfirmed = Boolean(
        createdOrder.shipping_name &&
        createdOrder.shipping_address &&
        createdOrder.shipping_city &&
        createdOrder.shipping_region &&
        createdOrder.shipping_postal_code &&
        createdOrder.shipping_country &&
        createdOrder.shipping_phone
      );
      setOrder({
        ...createdOrder,
        shipping_name: createdOrder.shipping_name || shipping.shipping_name,
        shipping_address: createdOrder.shipping_address || shipping.shipping_address,
        shipping_address_extra: createdOrder.shipping_address_extra || shipping.shipping_address_extra,
        shipping_city: createdOrder.shipping_city || shipping.shipping_city,
        shipping_region: createdOrder.shipping_region || shipping.shipping_region,
        shipping_postal_code: createdOrder.shipping_postal_code || shipping.shipping_postal_code,
        shipping_country: createdOrder.shipping_country || shipping.shipping_country,
        shipping_phone: createdOrder.shipping_phone || shipping.shipping_phone,
        shippingSaved: savedAddressConfirmed,
      });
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
        <h1 className="text-3xl font-display font-bold text-ink mb-3">Order placed</h1>
        <p className="text-gray-500 mb-2">Your order is confirmed for delivery.</p>
        <p className="text-sm text-gray-500 mb-6">Order ID: <strong className="text-ink">{order.id}</strong></p>
        <div className="card p-5 mb-6 text-left space-y-3">
          <div>
            <p className="text-xs text-gray-400 mb-1">Delivering to</p>
            <p className="text-sm font-semibold text-ink">{order.shipping_name}</p>
            <p className="text-sm text-gray-500">{order.shipping_address}{order.shipping_address_extra ? `, ${order.shipping_address_extra}` : ''}</p>
            <p className="text-sm text-gray-500">{order.shipping_city}, {order.shipping_region} {order.shipping_postal_code}</p>
            <p className="text-sm text-gray-500">{order.shipping_country} · {order.shipping_phone}</p>
            {!order.shippingSaved && (
              <p role="alert" className="text-xs text-amber-700 bg-amber-50 rounded-lg p-3 mt-3">
                The order service did not confirm that this address was saved. Restart the backend with the latest code before placing another order.
              </p>
            )}
          </div>
          <div className="border-t border-gray-100 pt-3 flex justify-between items-center">
            <span className="text-sm text-gray-500">{order.payment_method === 'card' ? 'Card' : 'Cash on delivery'}</span>
            <span className="text-xl font-bold text-ink">${Number(order.total).toFixed(2)}</span>
          </div>
        </div>
        <div className="flex gap-3 justify-center">
          <Link to="/profile?tab=orders" className="btn-primary">View Orders</Link>
          <Link to="/" className="btn-secondary">Continue Shopping</Link>
        </div>
      </div>
    </div>
  );

  if (cartLoading) return <div className="min-h-screen pt-28 text-center text-gray-400">Loading cart...</div>;

  if (!profileLoaded) return <div className="min-h-screen pt-28 text-center text-gray-400">Loading your saved details...</div>;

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

  const requiredProfileFields = [
    profile?.name,
    profile?.phone,
    profile?.address,
    profile?.apartment,
    profile?.city,
    profile?.region,
    profile?.zip,
    profile?.country,
  ];
  const missingProfileDetails = requiredProfileFields.some(value => !value || !value.trim());

  if (missingProfileDetails) return (
    <div className="min-h-screen pt-28 flex items-center justify-center px-4 bg-gray-50/50">
      <div className="card max-w-lg w-full p-7 text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto mb-4"><HiTruck className="w-7 h-7" /></div>
        <h1 className="text-2xl font-display font-bold text-ink mb-2">Complete your personal details</h1>
        <p className="text-sm leading-relaxed text-gray-500 mb-6">Add your phone and full delivery address, including the apartment, in your profile. Checkout will then be ready with those details filled in.</p>
        <Link to="/profile?returnTo=checkout" className="btn-primary justify-center">Complete Personal Details</Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen pt-20 bg-gray-50/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <p className="text-sm text-primary-600 font-semibold mb-2">SECURE CHECKOUT</p>
          <h1 className="section-title mb-4">Shipping &amp; payment</h1>
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <span className="w-7 h-7 rounded-full bg-primary-500 text-white flex items-center justify-center text-xs font-bold">1</span>
            <span className="font-semibold text-ink">Delivery details</span>
            <span className="h-px w-10 bg-gray-200" />
            <span className="w-7 h-7 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center text-xs font-bold">2</span>
            <span>Payment</span>
          </div>
        </div>

        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          <div className="space-y-6">
            <section className="card p-5 sm:p-7">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center"><HiTruck className="w-5 h-5" /></div>
                <div>
                  <h2 className="text-xl font-display font-bold text-ink">Shipping address</h2>
                  <p className="text-sm text-gray-400">Where should we deliver your order?</p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="sm:col-span-2 text-sm font-medium text-gray-600">Full name
                  <input className="input-field mt-1.5" autoComplete="name" name="shipping_name" value={shipping.shipping_name} onChange={updateShipping} required minLength="2" maxLength="150" />
                </label>
                <label className="sm:col-span-2 text-sm font-medium text-gray-600">Phone number
                  <input className="input-field mt-1.5" autoComplete="tel" type="tel" inputMode="numeric" pattern="[0-9]{10}" title="Enter exactly 10 digits" name="shipping_phone" value={shipping.shipping_phone} onChange={e => setShipping(current => ({ ...current, shipping_phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} required maxLength="10" />
                </label>
                <label className="sm:col-span-2 text-sm font-medium text-gray-600">Street address
                  <input className="input-field mt-1.5" autoComplete="street-address" name="shipping_address" value={shipping.shipping_address} onChange={updateShipping} required minLength="5" maxLength="250" />
                </label>
                <label className="sm:col-span-2 text-sm font-medium text-gray-600">Apartment, suite, etc. <span className="text-gray-400 font-normal">(optional)</span>
                  <input className="input-field mt-1.5" name="shipping_address_extra" value={shipping.shipping_address_extra} onChange={updateShipping} maxLength="250" />
                </label>
                <label className="text-sm font-medium text-gray-600">City
                  <input className="input-field mt-1.5" autoComplete="address-level2" name="shipping_city" value={shipping.shipping_city} onChange={updateShipping} required minLength="2" maxLength="100" />
                </label>
                <label className="text-sm font-medium text-gray-600">State / region
                  <input className="input-field mt-1.5" autoComplete="address-level1" name="shipping_region" value={shipping.shipping_region} onChange={updateShipping} required minLength="2" maxLength="100" />
                </label>
                <label className="text-sm font-medium text-gray-600">Postal code
                  <input className="input-field mt-1.5" autoComplete="postal-code" inputMode="numeric" pattern="[0-9]{6}" title="Enter exactly 6 digits" name="shipping_postal_code" value={shipping.shipping_postal_code} onChange={e => setShipping(current => ({ ...current, shipping_postal_code: e.target.value.replace(/\D/g, '').slice(0, 6) }))} required maxLength="6" />
                </label>
                <label className="text-sm font-medium text-gray-600">Country
                  <input className="input-field mt-1.5" autoComplete="country-name" name="shipping_country" value={shipping.shipping_country} onChange={updateShipping} required minLength="2" maxLength="100" />
                </label>
              </div>
            </section>

            <section className="card p-5 sm:p-7">
              <h2 className="text-xl font-display font-bold text-ink mb-1">Payment method</h2>
              <p className="text-sm text-gray-400 mb-5">Choose how you would like to pay.</p>
              <label className="flex gap-3 items-start border border-primary-200 bg-primary-50/50 rounded-xl p-4 cursor-pointer">
                <input type="radio" name="payment_method" value="cash_on_delivery" checked={shipping.payment_method === 'cash_on_delivery'} onChange={updateShipping} className="mt-1 accent-primary-500" />
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-ink">Cash on delivery</span>
                  <span className="block text-sm text-gray-500 mt-1">Pay the delivery person when your order arrives.</span>
                </span>
                <span className="badge bg-white text-primary-600">Available</span>
              </label>
              <label className={`flex gap-3 items-start border rounded-xl p-4 mt-3 cursor-pointer ${shipping.payment_method === 'card' ? 'border-primary-200 bg-primary-50/50' : 'border-gray-200'}`}>
                <input type="radio" name="payment_method" value="card" checked={shipping.payment_method === 'card'} onChange={updateShipping} className="mt-1 accent-primary-500" />
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-ink">Credit or debit card</span>
                  <span className="block text-sm text-gray-500 mt-1">Enter card details to place this demo order.</span>
                </span>
              </label>
              {shipping.payment_method === 'card' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <label className="sm:col-span-2 text-sm font-medium text-gray-600">Cardholder name
                    <input className="input-field mt-1.5" autoComplete="cc-name" name="cardholder" value={cardDetails.cardholder} onChange={e => setCardDetails(current => ({ ...current, cardholder: e.target.value }))} required maxLength="100" />
                  </label>
                  <label className="sm:col-span-2 text-sm font-medium text-gray-600">Card number
                    <input className="input-field mt-1.5" autoComplete="cc-number" inputMode="numeric" name="cardNumber" value={cardDetails.cardNumber} onChange={e => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                      const cardNumber = digits.replace(/(.{4})/g, '$1 ').trim();
                      setCardDetails(current => ({ ...current, cardNumber }));
                    }} required minLength="19" maxLength="19" pattern="[0-9]{4} [0-9]{4} [0-9]{4} [0-9]{4}" title="Enter 16 digits; spaces are added after every 4 digits" />
                  </label>
                  <label className="text-sm font-medium text-gray-600">CVV
                    <input className="input-field mt-1.5" autoComplete="cc-csc" inputMode="numeric" type="password" name="cvv" value={cardDetails.cvv} onChange={e => setCardDetails(current => ({ ...current, cvv: e.target.value.replace(/\D/g, '').slice(0, 3) }))} required minLength="3" maxLength="3" pattern="[0-9]{3}" title="Enter exactly 3 digits" />
                  </label>
                </div>
              )}
              <div className="flex items-center gap-2 mt-4 text-xs text-gray-400"><HiLockClosed className="w-4 h-4" /> Card details are used only for this demo form and are not sent or saved.</div>
            </section>
          </div>

          <aside className="card p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="text-xl font-display font-bold text-ink mb-5">Order summary</h2>
            <div className="space-y-4 max-h-80 overflow-auto pr-1">
              {items.map(item => (
                <div key={item.key} className="flex gap-3 items-center">
                  <div className="w-14 h-14 rounded-lg bg-gray-50 overflow-hidden flex-shrink-0">
                    {item.image && <img src={item.image} alt={item.name} className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-ink truncate">{item.name}</p>
                    <p className="text-xs text-gray-400">Qty: {item.qty}</p>
                  </div>
                  <p className="text-sm font-bold text-ink">${(item.price * item.qty).toFixed(2)}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-gray-100 mt-5 pt-4 space-y-3 text-sm">
              <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>${total.toFixed(2)}</span></div>
              <div className="flex justify-between text-gray-500"><span>Shipping</span><span className="text-emerald-600 font-medium">Free</span></div>
              <div className="flex justify-between items-baseline border-t border-gray-100 pt-4 text-ink"><span className="font-bold">Order total</span><span className="text-2xl font-display font-bold">${total.toFixed(2)}</span></div>
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full justify-center py-3.5 text-base mt-5 disabled:opacity-60">
              {submitting ? 'Placing Order...' : 'Place Order'}
            </button>
            <p className="text-xs leading-relaxed text-center text-gray-400 mt-3">By placing your order, you confirm that the shipping details above are correct.</p>
          </aside>
        </form>
      </div>
    </div>
  );
}
