import { useEffect, useState } from 'react';
import { getProductFacetsRequest, getProductsRequest } from '../api';

const emptyPage = { items: [], total: 0, page: 1, page_size: 12, total_pages: 0 };

export default function useProducts(options = {}) {
  const {
    search,
    category,
    min_price: minPrice,
    max_price: maxPrice,
    page = 1,
    page_size: pageSize = 12,
    sort = 'featured',
  } = options;
  const [result, setResult] = useState(emptyPage);
  const [facets, setFacets] = useState({ categories: [], min_price: null, max_price: null });
  const [productsLoading, setProductsLoading] = useState(true);
  const [facetsLoading, setFacetsLoading] = useState(true);
  const [productsError, setProductsError] = useState(null);
  const [facetsError, setFacetsError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setProductsLoading(true);
    setProductsError(null);
    getProductsRequest({
      search,
      category,
      min_price: minPrice,
      max_price: maxPrice,
      page,
      page_size: pageSize,
      sort,
    })
      .then(data => { if (!cancelled) setResult(data); })
      .catch(err => { if (!cancelled) setProductsError(err.message); })
      .finally(() => { if (!cancelled) setProductsLoading(false); });
    return () => { cancelled = true; };
  }, [search, category, minPrice, maxPrice, page, pageSize, sort, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    setFacetsLoading(true);
    setFacetsError(null);
    getProductFacetsRequest()
      .then(data => { if (!cancelled) setFacets(data); })
      .catch(err => { if (!cancelled) setFacetsError(err.message); })
      .finally(() => { if (!cancelled) setFacetsLoading(false); });
    return () => { cancelled = true; };
  }, [refreshKey]);

  return {
    products: result.items,
    total: result.total,
    page: result.page,
    pageSize: result.page_size,
    totalPages: result.total_pages,
    categories: ['All', ...facets.categories],
    minPrice: facets.min_price == null ? 0 : Number(facets.min_price),
    maxPrice: facets.max_price == null ? 0 : Number(facets.max_price),
    loading: productsLoading || facetsLoading,
    error: productsError || facetsError,
    retry: () => setRefreshKey(key => key + 1),
  };
}
