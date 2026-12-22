import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { HiAdjustments, HiX } from 'react-icons/hi';
import ProductCard from '../components/product/ProductCard';
import useProducts from '../hooks/useProducts';

const sortOptions = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('search') || '';
  const activeCategory = searchParams.get('category') || 'All';
  const requestedPage = Number(searchParams.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const sort = ['price-asc', 'price-desc'].includes(searchParams.get('sort'))
    ? searchParams.get('sort')
    : 'featured';
  const minPriceFilter = searchParams.get('min_price') || undefined;
  const maxPriceFilter = searchParams.get('max_price') || undefined;
  const {
    products,
    total,
    totalPages,
    categories,
    maxPrice: catalogMaxPrice,
    loading,
    error,
    retry,
  } = useProducts({
    search,
    category: activeCategory === 'All' ? undefined : activeCategory,
    min_price: minPriceFilter,
    max_price: maxPriceFilter,
    page,
    page_size: 12,
    sort,
  });
  const sliderMin = 0;
  const sliderMax = Math.max(sliderMin + 50, Math.ceil(catalogMaxPrice / 50) * 50);
  const minPrice = Math.min(sliderMax, Math.max(sliderMin, Number(minPriceFilter || sliderMin)));
  const maxPrice = Math.min(sliderMax, Math.max(sliderMin, Number(maxPriceFilter || sliderMax)));
  const [showFilters, setShowFilters] = React.useState(false);

  const updateParams = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value == null || value === '') next.delete(key);
      else next.set(key, String(value));
    });
    next.delete('page');
    setSearchParams(next);
  };

  const changePage = (nextPage) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) next.delete('page');
    else next.set('page', String(nextPage));
    setSearchParams(next);
  };

  const setMinPrice = (value) => {
    const nextMin = Number(value);
    updateParams({
      min_price: nextMin > sliderMin ? nextMin : null,
      max_price: nextMin > maxPrice ? nextMin : maxPriceFilter,
    });
  };

  const setMaxPrice = (value) => {
    const nextMax = Number(value);
    updateParams({
      min_price: nextMax < minPrice ? nextMax : minPriceFilter,
      max_price: nextMax < sliderMax ? nextMax : null,
    });
  };
  const setCategory = (value) => updateParams({ category: value === 'All' ? null : value });
  const clearPriceFilters = () => updateParams({ min_price: null, max_price: null });
  const resetFilters = () => updateParams({
    category: null,
    min_price: null,
    max_price: null,
    sort: null,
  });

  return (
    <div className="min-h-screen pt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          {search ? (
            <div>
              <h1 className="section-title mb-1">Search: "{search}"</h1>
              <p className="text-gray-400">{loading ? 'Loading results...' : `${total} results found`}</p>
            </div>
          ) : (
            <div>
              <h1 className="section-title mb-1">
                {activeCategory === 'All' ? 'All Products' : activeCategory}
              </h1>
              <p className="text-gray-400">{loading ? 'Loading products...' : `${total} products`}</p>
            </div>
          )}
        </div>

        <div className="flex gap-8">
          {/* Sidebar Filters — Desktop */}
          <aside className="hidden lg:block w-56 flex-shrink-0">
            <div className="sticky top-24 space-y-6">
              {/* Categories */}
              <div>
                <h3 className="font-semibold text-ink text-sm mb-3">Categories</h3>
                <div className="space-y-1">
                  {categories.map(cat => (
                    <button key={cat} onClick={() => setCategory(cat)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors duration-200 font-medium
                        ${activeCategory === cat ? 'bg-primary-50 text-primary-600' : 'text-gray-500 hover:text-ink hover:bg-gray-50'}`}>
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range */}
              <div className="space-y-4">
                <h3 className="font-semibold text-ink text-sm">Price range</h3>
                <label className="block text-xs text-gray-500">
                  Minimum: ${minPrice.toLocaleString()}
                  <input type="range" min={sliderMin} max={sliderMax} step="1"
                    value={minPrice} onChange={e => setMinPrice(e.target.value)}
                    className="w-full accent-primary-500 mt-2" />
                </label>
                <label className="block text-xs text-gray-500">
                  Maximum: ${maxPrice.toLocaleString()}
                  <input type="range" min={sliderMin} max={sliderMax} step="1"
                    value={maxPrice} onChange={e => setMaxPrice(e.target.value)}
                    className="w-full accent-primary-500 mt-2" />
                </label>
              </div>

              {/* Reset */}
              <button onClick={resetFilters}
                className="w-full btn-secondary text-sm py-2">
                Reset Filters
              </button>
            </div>
          </aside>

          {/* Main */}
          <div className="flex-1">
            {/* Toolbar */}
            <div className="flex items-center justify-between mb-6 gap-4">
              <button onClick={() => setShowFilters(!showFilters)}
                className="lg:hidden btn-secondary text-sm py-2">
                <HiAdjustments className="w-4 h-4" /> Filters
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <span className="text-sm text-gray-400 hidden sm:block">Sort by:</span>
                <select value={sort} onChange={e => updateParams({ sort: e.target.value === 'featured' ? null : e.target.value })}
                  className="text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-ink">
                  {sortOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            </div>

            {/* Mobile Filters */}
            {showFilters && (
              <div className="lg:hidden bg-gray-50 rounded-2xl p-4 mb-6 border border-gray-100">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-ink">Filters</h3>
                  <button onClick={() => setShowFilters(false)}><HiX className="w-5 h-5 text-gray-400" /></button>
                </div>
                <div className="flex flex-wrap gap-2 mb-4">
                  {categories.map(cat => (
                    <button key={cat} onClick={() => setCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
                        ${activeCategory === cat ? 'bg-primary-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="space-y-3">
                  <label className="block text-sm text-gray-500">
                    Minimum: <strong>${minPrice.toLocaleString()}</strong>
                    <input type="range" min={sliderMin} max={sliderMax} step="1" value={minPrice}
                      onChange={e => setMinPrice(e.target.value)}
                      className="w-full accent-primary-500 mt-2" />
                  </label>
                  <label className="block text-sm text-gray-500">
                    Maximum: <strong>${maxPrice.toLocaleString()}</strong>
                    <input type="range" min={sliderMin} max={sliderMax} step="1" value={maxPrice}
                      onChange={e => setMaxPrice(e.target.value)}
                      className="w-full accent-primary-500 mt-2" />
                  </label>
                </div>
              </div>
            )}

            {/* Active Filters */}
            {(activeCategory !== 'All' || minPriceFilter || maxPriceFilter || search) && (
              <div className="flex flex-wrap gap-2 mb-5">
                {activeCategory !== 'All' && (
                  <button className="badge bg-primary-50 text-primary-600 gap-1" onClick={() => setCategory('All')}>
                    {activeCategory} <HiX className="w-3 h-3" />
                  </button>
                )}
                {minPriceFilter && (
                  <button className="badge bg-primary-50 text-primary-600 gap-1" onClick={clearPriceFilters}>
                    From ${minPrice.toLocaleString()} <HiX className="w-3 h-3" />
                  </button>
                )}
                {maxPriceFilter && (
                  <button className="badge bg-primary-50 text-primary-600 gap-1" onClick={clearPriceFilters}>
                    Up to ${maxPrice.toLocaleString()} <HiX className="w-3 h-3" />
                  </button>
                )}
                {search && (
                  <span className="badge bg-primary-50 text-primary-600">Search: "{search}"</span>
                )}
              </div>
            )}

            {/* Grid */}
            {loading ? (
              <p className="text-center py-20 text-gray-400">Loading products...</p>
            ) : error ? (
              <div className="text-center py-20">
                <h3 className="font-semibold text-ink mb-2">Could not load products</h3>
                <p className="text-gray-400 text-sm mb-4">{error}</p>
                <button onClick={retry} className="btn-primary text-sm">Try Again</button>
              </div>
            ) : products.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
              </div>
            ) : (
              <div className="text-center py-20">
                <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl">🔍</div>
                <h3 className="font-semibold text-ink mb-2">No products found</h3>
                <p className="text-gray-400 text-sm mb-4">Try adjusting your filters</p>
                <button onClick={resetFilters}
                  className="btn-primary text-sm">Clear Filters</button>
              </div>
            )}
            {!loading && !error && totalPages > 1 && (
              <div className="flex items-center justify-center gap-4 mt-8">
                <button disabled={page <= 1} onClick={() => changePage(page - 1)}
                  className="btn-secondary text-sm disabled:opacity-50">Previous</button>
                <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
                <button disabled={page >= totalPages} onClick={() => changePage(page + 1)}
                  className="btn-secondary text-sm disabled:opacity-50">Next</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
