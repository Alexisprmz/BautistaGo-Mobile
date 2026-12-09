import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Colors, formatMoney } from "@bautistago/ui";
import { Icons } from "../components/Icons";
import { Header } from "../components/Header";
import { api, authStorage } from "../services/api";
import { orderStore } from "../store/order";
import type { Order } from "@bautistago/api-client";
import type { ScreenName } from "../types";

interface HistoryScreenProps {
  onNavigate: (screen: ScreenName) => void;
  onSelectOrder?: (order: Order) => void;
  onNotificationsPress?: () => void;
}

export function HistoryScreen({ onNavigate, onSelectOrder, onNotificationsPress }: HistoryScreenProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    if (!authStorage.getTokens()) {
      setLoading(false);
      return;
    }

    api.orders
      .getMyHistory(1, 20)
      .then((res) => {
        if (alive) {
          setOrders(res.data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.warn("Error al cargar historial", err);
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  const handleTrack = (order: Order) => {
    if ((order.status === "DELIVERED" || order.status === "CANCELLED") && onSelectOrder) {
      onSelectOrder(order);
      return;
    }
    orderStore.setActiveOrder(order);
    onNavigate("tracking");
  };

  return (
    <View style={styles.container}>
      <Header
        onAddressPress={() => {}}
        onNotificationsPress={onNotificationsPress}
        onProfilePress={() => onNavigate("profile")}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.titleRow}>
          <Icons.Receipt size={20} color={Colors.blue} />
          <Text style={styles.title}>Mis Pedidos Anteriores</Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.mutedText}>Cargando historial...</Text>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 40, marginBottom: 8 }}>🌮</Text>
            <Text style={styles.emptyTitle}>Aún no tienes pedidos</Text>
            <Text style={styles.emptySubtitle}>
              Pide tus carnitas favoritas recién salidas del cazo de cobre.
            </Text>
            <TouchableOpacity
              style={styles.menuBtn}
              onPress={() => onNavigate("menu")}
              activeOpacity={0.8}
            >
              <Text style={styles.menuBtnText}>Ir al Menú</Text>
            </TouchableOpacity>
          </View>
        ) : (
          orders.map((o) => (
            <TouchableOpacity
              key={o.id}
              style={styles.orderCard}
              onPress={() => handleTrack(o)}
              activeOpacity={0.8}
            >
              <View style={styles.orderCardHeader}>
                <View>
                  <Text style={styles.orderFolio}>#{o.orderNumber}</Text>
                  <Text style={styles.orderDate}>
                    {new Date(o.createdAt).toLocaleDateString("es-MX", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusBadgeText}>{o.status}</Text>
                </View>
              </View>

              <Text style={styles.orderSummary} numberOfLines={2}>
                {o.items.length} producto(s) · {o.deliveryAddress || "Para recoger"}
              </Text>

              <View style={styles.orderCardFooter}>
                <Text style={styles.orderTotal}>{formatMoney(o.total)}</Text>
                <View style={styles.trackLink}>
                  <Text style={styles.trackLinkText}>
                    {o.status === "DELIVERED" || o.status === "CANCELLED"
                      ? "Ver detalle"
                      : "Ver seguimiento"}
                  </Text>
                  <Icons.ArrowRight size={14} color={Colors.blue} />
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: "900",
    color: Colors.text,
  },
  centerBox: {
    padding: 40,
    alignItems: "center",
  },
  mutedText: {
    marginTop: 8,
    color: Colors.textMuted,
    fontSize: 12,
  },
  emptyCard: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 30,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.text,
  },
  emptySubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 16,
  },
  menuBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  menuBtnText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 13,
  },
  orderCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  orderCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  orderFolio: {
    fontSize: 15,
    fontWeight: "900",
    color: Colors.text,
  },
  orderDate: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  statusBadge: {
    backgroundColor: Colors.blueLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.blue,
  },
  orderSummary: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  orderCardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  orderTotal: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.text,
  },
  trackLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  trackLinkText: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.blue,
  },
});
