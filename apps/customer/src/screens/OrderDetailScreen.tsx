import React, { useEffect, useState } from "react";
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
import { api } from "../services/api";
import type { Order, Product } from "@bautistago/api-client";
import type { ScreenName } from "../types";

interface OrderDetailScreenProps {
  order: Order | null;
  onBack: () => void;
  onNavigate: (screen: ScreenName) => void;
  onNotificationsPress?: () => void;
}

function formatQuantityLabel(quantity: number, pricingType: string): string {
  if (pricingType === "BY_WEIGHT_KG") {
    return `${quantity} kg`;
  }
  if (pricingType === "BY_WEIGHT_G") {
    return `${quantity} g`;
  }
  return `${quantity} ${quantity === 1 ? "pza" : "pzas"}`;
}

export function OrderDetailScreen({
  order: initialOrder,
  onBack,
  onNavigate,
  onNotificationsPress,
}: OrderDetailScreenProps) {
  const [order, setOrder] = useState<Order | null>(initialOrder);
  const [productMap, setProductMap] = useState<Record<string, Product>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  useEffect(() => {
    let alive = true;
    if (!initialOrder) return;

    setLoading(true);
    Promise.allSettled([
      api.orders.getById(initialOrder.id),
      api.products.list(),
    ]).then(([orderRes, catalogRes]) => {
      if (!alive) return;
      if (orderRes.status === "fulfilled" && orderRes.value) {
        setOrder(orderRes.value);
      }
      if (catalogRes.status === "fulfilled" && Array.isArray(catalogRes.value)) {
        const map: Record<string, Product> = {};
        for (const p of catalogRes.value) {
          map[p.id] = p;
        }
        setProductMap(map);
      }
      setLoading(false);
    });

    return () => {
      alive = false;
    };
  }, [initialOrder?.id]);

  if (!order) {
    return (
      <View style={styles.container}>
        <Header
          onAddressPress={() => {}}
          onNotificationsPress={onNotificationsPress}
          onProfilePress={() => onNavigate("profile")}
        />
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No se encontró el detalle del pedido.</Text>
          <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.8}>
            <Icons.Back size={16} color="#FFF" />
            <Text style={styles.backButtonText}>Volver al Historial</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isDelivered = order.status === "DELIVERED";
  const isCancelled = order.status === "CANCELLED";

  const statusMeta = isDelivered
    ? {
        badge: "ENTREGADO",
        title: "¡Pedido entregado!",
        subtitle: "Entregado en tu domicilio",
        stepLabel: "Entregado y Cobrado",
        bg: "#DCFCE7",
        text: "#15803D",
      }
    : isCancelled
      ? {
          badge: "CANCELADO",
          title: "Pedido cancelado",
          subtitle: "Este pedido fue cancelado y no está activo",
          stepLabel: "Cancelado",
          bg: "#FEE2E2",
          text: "#B91C1C",
        }
      : {
          badge: order.status,
          title: "Detalle del pedido",
          subtitle: "Resumen de tu comanda",
          stepLabel: order.status,
          bg: "#DBEAFE",
          text: "#1D4ED8",
        };

  return (
    <View style={styles.container}>
      <Header
        onAddressPress={() => {}}
        onNotificationsPress={onNotificationsPress}
        onProfilePress={() => onNavigate("profile")}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <TouchableOpacity style={styles.topBackLink} onPress={onBack} activeOpacity={0.7}>
          <Icons.Back size={18} color={Colors.blue} />
          <Text style={styles.topBackText}>Volver al Historial</Text>
        </TouchableOpacity>

        {/* Tarjeta de estado final */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
              <Text style={[styles.statusBadgeText, { color: statusMeta.text }]}>
                {statusMeta.badge}
              </Text>
            </View>
            <Text style={styles.folioText}>#{order.orderNumber}</Text>
          </View>

          <Text style={styles.statusTitle}>{statusMeta.title}</Text>
          <Text style={styles.statusSubtitle}>{statusMeta.subtitle}</Text>

          <View style={styles.statusStepRow}>
            {isCancelled ? (
              <Icons.Alert size={18} color="#B91C1C" />
            ) : (
              <Icons.CheckCircle size={18} color="#059669" />
            )}
            <Text style={styles.statusStepText}>{statusMeta.stepLabel}</Text>
          </View>

          <Text style={styles.dateText}>
            {new Date(order.createdAt).toLocaleDateString("es-MX", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </View>

        {/* Dirección de entrega */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <Icons.Pin size={18} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Dirección de entrega</Text>
          </View>
          <Text style={styles.addressText}>
            {order.deliveryAddress || "Para recoger en tienda"}
          </Text>
        </View>

        {/* Detalle de productos */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <Icons.Utensils size={18} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Productos del pedido</Text>
            {loading && <ActivityIndicator size="small" color={Colors.primary} />}
          </View>

          {order.items.map((item, idx) => {
            const matchedProduct =
              (item as any).product ?? productMap[item.productId];
            const productName = matchedProduct?.name || `Producto #${item.productId}`;
            const qtyLabel = formatQuantityLabel(item.quantity, item.pricingTypeSnapshot);

            return (
              <View
                key={`${item.productId}-${idx}`}
                style={[styles.itemRow, idx > 0 && styles.itemRowBorder]}
              >
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{productName}</Text>
                  <Text style={styles.itemMeta}>
                    {qtyLabel} · {formatMoney(item.unitPriceSnapshot)} c/u
                  </Text>
                  {!!item.notes && (
                    <Text style={styles.itemNotes}>Notas: {item.notes}</Text>
                  )}
                </View>
                <Text style={styles.itemSubtotal}>{formatMoney(item.subtotal)}</Text>
              </View>
            );
          })}
        </View>

        {/* Resumen de pago */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <Icons.Receipt size={18} color={Colors.blue} />
            <Text style={styles.sectionTitle}>Resumen de pago</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatMoney(order.subtotal)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Envío</Text>
            <Text style={styles.summaryValue}>{formatMoney(order.deliveryFee)}</Text>
          </View>
          <View style={[styles.summaryRow, styles.summaryTotalRow]}>
            <Text style={styles.summaryTotalLabel}>Total</Text>
            <Text style={styles.summaryTotalValue}>{formatMoney(order.total)}</Text>
          </View>
        </View>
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
    paddingBottom: 32,
  },
  topBackLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  topBackText: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.blue,
  },
  statusCard: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "900",
  },
  folioText: {
    fontSize: 14,
    fontWeight: "900",
    color: Colors.text,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: Colors.text,
  },
  statusSubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 2,
  },
  statusStepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  statusStepText: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.text,
  },
  dateText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 6,
  },
  sectionCard: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: Colors.text,
  },
  addressText: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: 10,
  },
  itemRowBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  itemInfo: {
    flex: 1,
    paddingRight: 12,
  },
  itemName: {
    fontSize: 14,
    fontWeight: "800",
    color: Colors.text,
  },
  itemMeta: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  itemNotes: {
    fontSize: 12,
    color: Colors.blue,
    marginTop: 4,
    fontStyle: "italic",
  },
  itemSubtotal: {
    fontSize: 14,
    fontWeight: "900",
    color: Colors.text,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.text,
  },
  summaryTotalRow: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    marginBottom: 0,
  },
  summaryTotalLabel: {
    fontSize: 15,
    fontWeight: "900",
    color: Colors.text,
  },
  summaryTotalValue: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.primary,
  },
  emptyBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 16,
  },
  emptyText: {
    fontSize: 15,
    color: Colors.textMuted,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  backButtonText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 13,
  },
});
