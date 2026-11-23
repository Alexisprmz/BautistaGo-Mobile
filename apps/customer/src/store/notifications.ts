import { useState, useEffect } from "react";
import type { OrderStatus } from "@bautistago/api-client";

export interface AppNotification {
  id: string;
  orderId: string;
  status: OrderStatus;
  title: string;
  message: string;
  emoji: string;
  timestamp: number;
  read: boolean;
}

let notifications: AppNotification[] = [];
let activeToast: AppNotification | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

export function playChime() {
  if (typeof window !== "undefined" && (window.AudioContext || (window as any).webkitAudioContext)) {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Tono 1
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(587.33, now); // Re (D5)
      gain1.gain.setValueAtTime(0.25, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      // Tono 2 (armonioso más agudo)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(880, now + 0.12); // La (A5)
      gain2.gain.setValueAtTime(0.28, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.6);
    } catch {
      // Ignorado si las políticas de autoplay bloquean audio antes de interacción
    }
  }
}

export function getStatusNotification(
  status: OrderStatus,
  orderNumber?: string
): { title: string; message: string; emoji: string } {
  const folioSuffix = orderNumber ? ` (Folio #${orderNumber})` : "";
  switch (status) {
    case "PENDING_KITCHEN":
      return {
        title: `📋 Pedido Recibido${folioSuffix}`,
        message: "Tu comanda ha sido confirmada y enviada a la cocina del cazo.",
        emoji: "📋",
      };
    case "IN_PREPARATION":
      return {
        title: `🍲 En el Cazo y Pesaje${folioSuffix}`,
        message: "¡Tus carnitas se están dorando y pesando al momento en el cazo!",
        emoji: "🍲",
      };
    case "READY_FOR_PICKUP":
      return {
        title: `📦 Empacado y Listo${folioSuffix}`,
        message: "Tus porciones están empacadas con salsas, limones y tortillas calientes.",
        emoji: "📦",
      };
    case "OUT_FOR_DELIVERY":
      return {
        title: `🛵 ¡Pedido en Camino!${folioSuffix}`,
        message: "El repartidor va en ruta hacia tu domicilio con tu caja térmica.",
        emoji: "🛵",
      };
    case "DELIVERED":
      return {
        title: `🎉 ¡Pedido Entregado!${folioSuffix}`,
        message: "¡Tu pedido ha sido entregado en tus manos! Que disfrutes tus carnitas.",
        emoji: "🎉",
      };
    case "CANCELLED":
      return {
        title: `❌ Pedido Cancelado${folioSuffix}`,
        message: "Tu comanda ha sido cancelada.",
        emoji: "❌",
      };
    default:
      return {
        title: `Actualización de Pedido${folioSuffix}`,
        message: `Estado actual: ${status}`,
        emoji: "🔔",
      };
  }
}

export const notificationStore = {
  getNotifications: () => notifications,
  getActiveToast: () => activeToast,
  getUnreadCount: () => notifications.filter((n) => !n.read).length,

  pushStatusChange: (status: OrderStatus, orderId: string, orderNumber?: string) => {
    const info = getStatusNotification(status, orderNumber);
    const newNotif: AppNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      orderId,
      status,
      title: info.title,
      message: info.message,
      emoji: info.emoji,
      timestamp: Date.now(),
      read: false,
    };

    notifications = [newNotif, ...notifications];
    activeToast = newNotif;
    notify();

    // Reproducir sonido
    playChime();

    // Notificación nativa del navegador si tiene permisos
    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        if (Notification.permission === "granted") {
          new Notification(info.title, {
            body: info.message,
            icon: "/logo.jpg",
          });
        } else if (Notification.permission === "default") {
          Notification.requestPermission();
        }
      } catch {
        /* Ignorado */
      }
    }
  },

  dismissToast: () => {
    activeToast = null;
    notify();
  },

  markAllAsRead: () => {
    notifications = notifications.map((n) => ({ ...n, read: true }));
    notify();
  },

  clearAll: () => {
    notifications = [];
    activeToast = null;
    notify();
  },

  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useNotifications() {
  const [, setTick] = useState(0);

  useEffect(() => {
    return notificationStore.subscribe(() => setTick((t) => t + 1));
  }, []);

  return {
    notifications: notificationStore.getNotifications(),
    activeToast: notificationStore.getActiveToast(),
    unreadCount: notificationStore.getUnreadCount(),
    dismissToast: notificationStore.dismissToast,
    markAllAsRead: notificationStore.markAllAsRead,
    clearAll: notificationStore.clearAll,
  };
}
