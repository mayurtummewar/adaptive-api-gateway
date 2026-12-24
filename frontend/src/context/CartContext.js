import React, { createContext, useContext, useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  addCartItemRequest,
  getCartRequest,
  removeCartItemRequest,
  updateCartItemRequest,
} from '../api';
import { useAuth } from './AuthContext';

const CartContext = createContext();

export function CartProvider({ children }) {
  const { user, token, loading: authLoading, promptForSignIn } = useAuth();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    localStorage.removeItem('techmart_cart');
    localStorage.removeItem('techmart_orders');
  }, []);

  useEffect(() => {
    if (authLoading) return undefined;
    if (!user || !token) {
      setItems([]);
      setTotal(0);
      setError(null);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setItems([]);
    setTotal(0);
    setLoading(true);
    setError(null);
    getCartRequest(token)
      .then(cart => {
        if (cancelled) return;
        setItems(cart.items);
        setTotal(cart.total);
      })
      .catch(err => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [authLoading, token, user]);

  const applyCartRequest = async (request) => {
    try {
      const cart = await request;
      setItems(cart.items);
      setTotal(cart.total);
      setError(null);
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    }
  };

  const addItem = (product, quantity = 1) => {
    if (!user || !token) {
      promptForSignIn();
      return Promise.resolve(false);
    }
    return applyCartRequest(addCartItemRequest(product.id, quantity, token));
  };

  const removeItem = (productId) =>
    applyCartRequest(removeCartItemRequest(productId, token));

  const updateQty = (productId, quantity) =>
    quantity < 1
      ? removeItem(productId)
      : applyCartRequest(updateCartItemRequest(productId, quantity, token));

  const clearCart = () => {
    setItems([]);
    setTotal(0);
  };
  const count = items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <CartContext.Provider value={{ items, isOpen, setIsOpen, addItem, removeItem, updateQty, clearCart, total, count, loading, error }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
