const getApiUrl = () => {
  if (typeof window !== "undefined" && window.location?.hostname) {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return `http://${host}:3000/api`;
    }
    // En producción web (Vercel), usar el proxy interno /api para evitar bloqueos de CORS
    return "/api";
  }
  if (typeof process !== "undefined" && process.env) {
    if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
    if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
    if (process.env.BACKEND_API_URL) return `${process.env.BACKEND_API_URL}/api`;
  }
  return "https://bautistago-backend.onrender.com/api";
};

export const API_URL = getApiUrl();
export const DEFAULT_API_HOST = API_URL.replace(/\/api\/?$/, "");

// ─── Tipos de dominio ────────────────────────────────────────────────

export type UserRole = "CUSTOMER" | "KITCHEN_OPERATOR" | "DELIVERY_DRIVER" | "ADMIN";

export type OrderStatus =
  | "PENDING_KITCHEN"
  | "IN_PREPARATION"
  | "READY_FOR_PICKUP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export type OrderType = "COUNTER" | "DINE_IN" | "DELIVERY";

export type PricingType = "BY_WEIGHT_KG" | "BY_WEIGHT_G" | "BY_PIECE";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResponse extends AuthTokens {
  user: AuthUser;
}

export interface OrderItem {
  productId: string;
  quantity: number;
  unitPriceSnapshot: number;
  subtotal: number;
  notes?: string | null;
  pricingTypeSnapshot: PricingType;
}

export interface Order {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  customerId: string | null;
  deliveryAddress: string | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  driverId: string | null;
  version: number;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  pricingType: PricingType;
  category: string;
  imageUrl: string | null;
  isAvailable: boolean;
  deletedAt: string | null;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

export interface CreateOrderItemInput {
  productId: string;
  quantity: number;
  unitPrice: number;
  pricingTypeSnapshot?: PricingType;
  notes?: string;
}

export interface CreateOrderInput {
  orderType: OrderType;
  deliveryAddress?: string | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  deliveryFee?: number;
  notes?: string | null;
  items: CreateOrderItemInput[];
}

// ─── Manejo de Errores ───────────────────────────────────────────────

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// ─── Almacén de Tokens y Cliente ─────────────────────────────────────

export interface TokenStore {
  getTokens(): AuthTokens | null;
  setTokens(tokens: AuthTokens): void;
  onSessionExpired(): void;
}

type Query = Record<string, string | number | boolean | undefined>;

function buildQuery(query?: Query): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined) params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

async function parseError(res: Response): Promise<ApiError> {
  let message = `Error HTTP ${res.status}`;
  let code: string | undefined;
  try {
    const body = await res.json();
    message = body?.message ?? body?.error ?? message;
    code = body?.code;
  } catch {
    /* vacio */
  }
  return new ApiError(res.status, message, code);
}

export function createApiClient(store: TokenStore, baseUrl: string = API_URL) {
  let refreshing: Promise<AuthTokens | null> | null = null;

  async function refreshTokens(): Promise<AuthTokens | null> {
    const current = store.getTokens();
    if (!current?.refreshToken) return null;

    refreshing ??= (async () => {
      try {
        const res = await fetch(`${baseUrl}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
        });
        if (!res.ok) return null;
        const tokens = (await res.json()) as AuthTokens;
        store.setTokens(tokens);
        return tokens;
      } catch {
        return null;
      } finally {
        setTimeout(() => (refreshing = null), 0);
      }
    })();

    return refreshing;
  }

  async function request<T>(
    method: string,
    path: string,
    opts: { body?: unknown; query?: Query; auth?: boolean } = {},
  ): Promise<T> {
    const { body, query, auth = true } = opts;

    const doFetch = (token?: string) =>
      fetch(`${baseUrl}${path}${buildQuery(query)}`, {
        method,
        headers: {
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

    let res = await doFetch(auth ? store.getTokens()?.accessToken : undefined);

    if (res.status === 401 && auth) {
      const renewed = await refreshTokens();
      if (!renewed) {
        store.onSessionExpired();
        throw new ApiError(401, "Sesión expirada. Inicia sesión de nuevo.");
      }
      res = await doFetch(renewed.accessToken);
    }

    if (!res.ok) throw await parseError(res);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  return {
    refreshTokens,

    auth: {
      login: (email: string, password: string) =>
        request<LoginResponse>("POST", "/auth/login", {
          body: { email, password },
          auth: false,
        }),
      register: (data: { name: string; email: string; password: string; phone?: string }) =>
        request<LoginResponse>("POST", "/auth/register", {
          body: data,
          auth: false,
        }),
      logout: (refreshToken: string) =>
        request<{ message: string }>("POST", "/auth/logout", { body: { refreshToken } }),
      me: () => request<AuthUser & { isActive: boolean }>("GET", "/auth/me"),
    },

    products: {
      list: (includeAll = false) =>
        request<Product[]>("GET", "/products", { query: { includeAll }, auth: false }),
      getById: (id: string) => request<Product>("GET", `/products/${id}`, { auth: false }),
    },

    orders: {
      create: (data: CreateOrderInput) =>
        request<Order>("POST", "/orders", { body: data }),
      getById: (id: string) => request<Order>("GET", `/orders/${id}`),
      getMyHistory: (page = 1, limit = 20) =>
        request<Paginated<Order>>("GET", "/orders/my-history", { query: { page, limit } }),
      cancel: (id: string, reason?: string) =>
        request<Order>("POST", `/orders/${id}/cancel`, { body: reason ? { reason } : {} }),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
