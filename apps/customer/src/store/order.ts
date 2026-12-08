import { useState, useEffect } from "react";
import type { Order, OrderStatus } from "@bautistago/api-client";
import { api, authStorage, getSocket } from "../services/api";
import { WS_CLIENT_EVENTS, WS_SERVER_EVENTS, type OrderStatusChangedPayload, type TelemetryLocationPayload } from "@bautistago/ws-client";
import { notificationStore } from "./notifications";

export interface DriverTelemetry {
  latitude: number;
  longitude: number;
  speed?: number;
  timestamp: number;
}

let activeOrder: Order | null = null;
let driverLocation: DriverTelemetry | null = null;
let socketInitialized = false;
let pollTimer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

async function reconcileActiveOrder() {
  const current = activeOrder;
  if (!current || !authStorage.getTokens()) return;
  if (current.status === "DELIVERED" || current.status === "CANCELLED") {
    stopPolling();
    return;
  }
  try {
    const fresh = await api.orders.getById(current.id);
    if (!fresh) return;
    const statusChanged = fresh.status !== current.status;
    const driverChanged = fresh.driverId !== current.driverId;
    if (statusChanged || driverChanged) {
      activeOrder = fresh;
      if (statusChanged) {
        notificationStore.pushStatusChange(fresh.status, fresh.id, fresh.orderNumber);
      }
      if (fresh.status === "DELIVERED" || fresh.status === "CANCELLED") {
        stopPolling();
      }
      notify();
    }
  } catch {
    // Ignorar fallos de red transitorios durante reconciliación
  }
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    void reconcileActiveOrder();
  }, 6000);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function initGlobalSocket() {
  if (socketInitialized) return;
  socketInitialized = true;
  const socket = getSocket();

  socket.on("connect", () => {
    const current = orderStore.getActiveOrder();
    if (current) {
      socket.emit(WS_CLIENT_EVENTS.ORDER_SUBSCRIBE, current.id);
      void reconcileActiveOrder();
    }
  });

  socket.on(WS_SERVER_EVENTS.ORDER_STATUS_CHANGED, (payload: OrderStatusChangedPayload) => {
    const current = orderStore.getActiveOrder();
    if (current && current.id === payload.orderId) {
      orderStore.updateStatus(payload.status);
    } else {
      notificationStore.pushStatusChange(payload.status, payload.orderId);
    }
  });

  socket.on(WS_SERVER_EVENTS.TELEMETRY_LOCATION, (payload: TelemetryLocationPayload) => {
    orderStore.setDriverLocation({
      latitude: payload.coords.lat,
      longitude: payload.coords.lng,
      speed: payload.coords.speed,
      timestamp: payload.timestamp,
    });
  });
}

export const orderStore = {
  getActiveOrder: () => activeOrder,
  getDriverLocation: () => driverLocation,

  initGlobalSocket,

  setActiveOrder: (order: Order | null) => {
    activeOrder = order;
    initGlobalSocket();
    if (order) {
      const socket = getSocket();
      if (!socket.connected && authStorage.getTokens()?.accessToken) {
        socket.connect();
      }
      socket.emit(WS_CLIENT_EVENTS.ORDER_SUBSCRIBE, order.id);
      if (order.status !== "DELIVERED" && order.status !== "CANCELLED") {
        startPolling();
      } else {
        stopPolling();
      }
    } else {
      stopPolling();
    }
    notify();
  },

  updateStatus: (status: OrderStatus) => {
    if (activeOrder) {
      if (activeOrder.status !== status) {
        activeOrder = { ...activeOrder, status };
        notificationStore.pushStatusChange(status, activeOrder.id, activeOrder.orderNumber);
        notify();
      }
    }
  },

  setDriverLocation: (telemetry: DriverTelemetry) => {
    driverLocation = telemetry;
    notify();
  },

  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useActiveOrder() {
  const [, setTick] = useState(0);

  useEffect(() => {
    orderStore.initGlobalSocket();
    const unsub = orderStore.subscribe(() => setTick((t) => t + 1));
    return unsub;
  }, []);

  return {
    activeOrder: orderStore.getActiveOrder(),
    driverLocation: orderStore.getDriverLocation(),
    setActiveOrder: orderStore.setActiveOrder,
  };
}
