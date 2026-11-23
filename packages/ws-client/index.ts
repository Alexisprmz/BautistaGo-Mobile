const getWsUrl = () => {
  if (typeof process !== "undefined" && process.env) {
    if (process.env.EXPO_PUBLIC_WS_URL) return process.env.EXPO_PUBLIC_WS_URL;
    if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  }
  if (typeof window !== "undefined" && window.location?.hostname) {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return `http://${host}:3000`;
    }
  }
  return "https://bautistago-backend.onrender.com";
};

export const WS_URL = getWsUrl();

export const WS_CLIENT_EVENTS = {
  ORDER_SUBSCRIBE: "order:subscribe",
} as const;

export const WS_SERVER_EVENTS = {
  ORDER_STATUS_CHANGED: "order:status_changed",
  TELEMETRY_LOCATION: "telemetry:location",
} as const;

export interface OrderStatusChangedPayload {
  orderId: string;
  status:
    | "PENDING_KITCHEN"
    | "IN_PREPARATION"
    | "READY_FOR_PICKUP"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "CANCELLED";
}

export interface TelemetryLocationPayload {
  coords: {
    lat: number;
    lng: number;
    accuracy: number;
    speed?: number;
  };
  timestamp: number;
}
