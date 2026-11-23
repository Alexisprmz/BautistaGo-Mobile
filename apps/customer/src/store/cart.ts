import { useState, useEffect } from "react";
import type { CartItem } from "../types";

let cartItems: CartItem[] = [];
const listeners = new Set<(items: CartItem[]) => void>();

function notify() {
  listeners.forEach((l) => l([...cartItems]));
}

export const cartStore = {
  getItems: () => cartItems,
  addItem: (item: Omit<CartItem, "id">) => {
    const id = `${item.product.id}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    cartItems = [...cartItems, { ...item, id }];
    notify();
  },
  updateQuantity: (id: string, delta: number) => {
    cartItems = cartItems
      .map((it) => {
        if (it.id !== id) return it;
        const isWeightKg = it.product.pricingType === "BY_WEIGHT_KG";
        const isWeightG = it.product.pricingType === "BY_WEIGHT_G";

        let newQty = Number((it.quantity + delta).toFixed(3));
        if (newQty <= 0) return null;

        let newGrams = it.grams;
        let newSubtotal = 0;

        if (isWeightKg) {
          // delta está en kg (ej. 0.25 kg = 250g)
          newGrams = Math.round(newQty * 1000);
          newSubtotal = Number(((it.unitPrice / 1000) * newGrams).toFixed(2));
        } else if (isWeightG) {
          // delta está en gramos
          newGrams = Math.round(newQty);
          newSubtotal = Number((it.unitPrice * newGrams).toFixed(2));
        } else {
          // BY_PIECE: piezas exactas enteras
          newQty = Math.max(0, Math.round(newQty));
          if (newQty <= 0) return null;
          newSubtotal = Number((it.unitPrice * newQty).toFixed(2));
        }

        return {
          ...it,
          quantity: newQty,
          grams: newGrams,
          subtotal: newSubtotal,
        };
      })
      .filter((it): it is CartItem => it !== null);
    notify();
  },
  removeItem: (id: string) => {
    cartItems = cartItems.filter((it) => it.id !== id);
    notify();
  },
  clear: () => {
    cartItems = [];
    notify();
  },
  subscribe: (l: (items: CartItem[]) => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useCart() {
  const [items, setItems] = useState<CartItem[]>(cartStore.getItems());

  useEffect(() => {
    return cartStore.subscribe(setItems);
  }, []);

  const totalCount = items.length;
  const subtotal = Number(items.reduce((sum, it) => sum + it.subtotal, 0).toFixed(2));
  const deliveryFee = subtotal > 0 ? 25.0 : 0; // Solo cobrar envío si hay productos
  const total = subtotal > 0 ? Number((subtotal + deliveryFee).toFixed(2)) : 0;

  return {
    items,
    totalCount,
    subtotal,
    deliveryFee,
    total,
    addItem: cartStore.addItem,
    updateQuantity: cartStore.updateQuantity,
    removeItem: cartStore.removeItem,
    clear: cartStore.clear,
  };
}
