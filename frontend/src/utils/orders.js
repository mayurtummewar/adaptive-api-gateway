// Orders are stored in localStorage (no backend). Tracking progress is simulated
// from the time elapsed since the order was placed.
const KEY = 'techmart_orders';

// Minutes after placing the order at which each stage is reached.
// Demo timings so tracking is visible quickly. For realistic timing, use days:
// e.g. [0, 24*60, 2*24*60, 4*24*60, 5*24*60]
export const STAGES = [
  { label: 'Order Placed',     desc: 'We have received your order.',          minutes: 0 },
  { label: 'Processing',       desc: 'Your items are being packed.',          minutes: 1 },
  { label: 'Shipped',          desc: 'Your package is on its way.',           minutes: 3 },
  { label: 'Out for Delivery', desc: 'The courier is near your address.',     minutes: 6 },
  { label: 'Delivered',        desc: 'Package delivered. Enjoy!',             minutes: 10 },
];

const readAll = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
};

export const getOrders = (userId) =>
  readAll().filter(o => o.userId === userId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

export const addOrder = ({ userId, items, shipping, totals }) => {
  const order = {
    id: 'TM-' + Date.now().toString().slice(-8),
    userId,
    createdAt: new Date().toISOString(),
    items: items.map(i => ({
      id: i.id, name: i.name, image: i.image, price: i.price, qty: i.qty, selectedColor: i.selectedColor || null,
    })),
    shipping,
    totals,
  };
  localStorage.setItem(KEY, JSON.stringify([...readAll(), order]));
  return order;
};

// Returns the index of the current stage in STAGES.
export const getStageIndex = (order, now = Date.now()) => {
  const mins = (now - new Date(order.createdAt).getTime()) / 60000;
  let idx = 0;
  STAGES.forEach((s, i) => { if (mins >= s.minutes) idx = i; });
  return idx;
};
