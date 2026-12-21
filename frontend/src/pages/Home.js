import React from 'react';
import { Link } from 'react-router-dom';
import { HiArrowRight, HiShieldCheck, HiTruck, HiRefresh, HiSupport } from 'react-icons/hi';
import ProductCard from '../components/product/ProductCard';
import useProducts from '../hooks/useProducts';

const features = [
  { icon: HiTruck, title: 'Live Catalog', desc: 'Products loaded from the API' },
  { icon: HiShieldCheck, title: 'Account Cart', desc: 'Cart saved to your account' },
  { icon: HiRefresh, title: 'Order History', desc: 'View your created orders' },
  { icon: HiSupport, title: 'Sign In', desc: 'Required to save your cart' },
];

export default function Home() {
  const { products, loading, error, retry } = useProducts();
  const categories = [...new Set(products.map(product => product.category))];
  const featured = products.slice(0, 4);
  const heroProduct = products[0];

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="pt-24 pb-16 bg-gradient-to-br from-slate-50 via-blue-50/30 to-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-2 bg-primary-50 border border-primary-100 text-primary-600 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
                <span className="w-2 h-2 bg-primary-500 rounded-full animate-pulse" />
                Explore the Catalog
              </div>
              <h1 className="text-5xl lg:text-6xl font-display font-bold text-ink leading-tight mb-6 text-balance">
                Shop Our
                <span className="text-primary-500 block">Live Catalog</span>
              </h1>
              <p className="text-gray-500 text-lg leading-relaxed mb-8 max-w-lg">
                Browse products, save them to your account cart, and create orders online.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link to="/products" className="btn-primary text-base px-6 py-3">
                  Shop Now <HiArrowRight className="w-4 h-4" />
                </Link>
                <Link to="/products" className="btn-secondary text-base px-6 py-3">
                  Browse Products
                </Link>
              </div>

              {/* Stats */}
              <div className="flex gap-8 mt-10 pt-8 border-t border-gray-100">
                {[{ val: loading ? '…' : products.length, label: 'Products available' }].map(s => (
                  <div key={s.label}>
                    <p className="font-display text-2xl font-bold text-ink">{s.val}</p>
                    <p className="text-gray-400 text-sm">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero Product Visual */}
            <div className="relative animate-fade-in" style={{ animationDelay: '200ms' }}>
              <div className="relative bg-gradient-to-br from-gray-100 to-gray-50 rounded-3xl overflow-hidden aspect-square max-w-lg mx-auto">
                {heroProduct && (
                  <>
                    {heroProduct.image && (
                      <img src={heroProduct.image} alt={heroProduct.name} className="w-full h-full object-cover" />
                    )}
                    <Link to={`/products/${heroProduct.id}`} className="absolute bottom-6 left-6 right-6 bg-white rounded-2xl shadow-card px-4 py-3">
                      <p className="text-xs text-gray-400 font-medium">{heroProduct.brand}</p>
                      <p className="font-bold text-ink text-sm">{heroProduct.name}</p>
                      <p className="text-primary-500 font-bold text-sm">${heroProduct.price.toLocaleString()}</p>
                    </Link>
                  </>
                )}
                {!heroProduct && !loading && !error && (
                  <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                    No products available yet
                  </div>
                )}
              </div>
              {/* Decorative blob */}
              <div className="absolute -z-10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary-100/50 rounded-full blur-3xl" />
            </div>
          </div>
        </div>
      </section>

      {/* Feature Bar */}
      <section className="border-y border-gray-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-gray-100">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-center gap-3 px-6 py-5">
                <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-primary-500" />
                </div>
                <div>
                  <p className="font-semibold text-ink text-sm">{title}</p>
                  <p className="text-gray-400 text-xs">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-primary-500 text-sm font-semibold mb-1 tracking-wide uppercase">Browse By</p>
            <h2 className="section-title">Categories</h2>
          </div>
          <Link to="/products" className="btn-ghost text-sm hidden sm:flex">
            View All <HiArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {loading ? (
          <p className="text-gray-400">Loading categories...</p>
        ) : error ? (
          <div className="text-sm text-gray-500">
            <p className="mb-3">{error}</p>
            <button onClick={retry} className="btn-secondary">Try Again</button>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {categories.map((cat, i) => (
            <Link key={cat} to={`/products?category=${encodeURIComponent(cat)}`}
              className="card p-4 text-center hover:border-primary-200 hover:bg-primary-50 transition-all duration-200 group"
              style={{ animationDelay: `${i * 50}ms` }}>
              <div className="w-10 h-10 bg-gray-100 group-hover:bg-primary-100 rounded-xl mx-auto mb-2 flex items-center justify-center text-lg transition-colors duration-200">
                {['📱','💻','🎵','⌚','📷','🎮','🔌'][i % 7]}
              </div>
              <p className="text-xs font-semibold text-gray-600 group-hover:text-primary-600 transition-colors duration-200 leading-tight">{cat}</p>
            </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Products */}
      <section className="py-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-primary-500 text-sm font-semibold mb-1 tracking-wide uppercase">From Our Catalog</p>
            <h2 className="section-title">Products</h2>
          </div>
          <Link to="/products" className="btn-ghost text-sm hidden sm:flex">
            See All <HiArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {loading ? (
          <p className="text-gray-400">Loading products...</p>
        ) : error ? (
          <div className="text-sm text-gray-500">
            <p className="mb-3">{error}</p>
            <button onClick={retry} className="btn-secondary">Try Again</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
          </div>
        )}
      </section>
    </div>
  );
}
