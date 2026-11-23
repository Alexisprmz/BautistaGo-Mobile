export const WS_URL =
  typeof window !== "undefined" && window.location && window.location.hostname
    ? `http://${window.location.hostname}:3000`
    : "http://localhost:3000";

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
