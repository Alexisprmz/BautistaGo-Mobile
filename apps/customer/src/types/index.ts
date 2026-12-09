import type { Order, OrderStatus, Product } from "@bautistago/api-client";

export type ScreenName = "menu" | "product_detail" | "checkout" | "tracking" | "history" | "order_detail" | "profile";

export interface CartCustomization {
  proportion?: "con_cuerito" | "sin_cuerito";
  cooking?: "jugosa" | "bien_doradita";
  complements: string[];
  notes?: string;
}

export interface CartItem {
  id: string; // unique cart entry ID
  product: Product;
  quantity: number; // kilos (e.g. 0.5) or pieces (e.g. 3)
  grams?: number; // for weight items (e.g. 500)
  unitPrice: number;
  subtotal: number;
  customization?: CartCustomization;
}

export interface DeliveryAddress {
  street: string;
  neighborhood: string;
  city: string;
  notes?: string;
  latitude: number;
  longitude: number;
}
