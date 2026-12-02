"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CartItem } from "@/lib/types";

type CartContextValue = {
  items: CartItem[];
  count: number;
  add: (productId: string) => void;
  change: (productId: string, delta: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "alma-cart-v1";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as CartItem[];
        if (Array.isArray(parsed)) {
          setItems(parsed.filter((item) => typeof item.productId === "string" && Number.isSafeInteger(item.quantity) && item.quantity > 0));
        }
      }
    } catch {
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* Storage may be disabled by the browser. */ }
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Storage may be disabled by the browser. */ }
  }, [items, hydrated]);

  const add = useCallback((productId: string) => {
    setItems((current) => {
      const match = current.find((item) => item.productId === productId);
      if (!match) return [...current, { productId, quantity: 1 }];
      return current.map((item) => item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item);
    });
  }, []);

  const change = useCallback((productId: string, delta: number) => {
    setItems((current) => current
      .map((item) => item.productId === productId ? { ...item, quantity: item.quantity + delta } : item)
      .filter((item) => item.quantity > 0));
  }, []);

  const remove = useCallback((productId: string) => {
    setItems((current) => current.filter((item) => item.productId !== productId));
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const count = items.reduce((total, item) => total + item.quantity, 0);
  const value = useMemo(() => ({ items, count, add, change, remove, clear }), [items, count, add, change, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart debe usarse dentro de CartProvider.");
  return context;
}
