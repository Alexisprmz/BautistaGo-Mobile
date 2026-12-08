import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
} from "react-native";
import { Colors, formatMoney } from "@bautistago/ui";
import { Icons } from "../components/Icons";
import { Header } from "../components/Header";
import { RouteMap, BAUTISTAGO_ORIGIN } from "../components/RouteMap";
import { useActiveOrder, orderStore } from "../store/order";
import { api, authStorage } from "../services/api";
import type { OrderStatus } from "@bautistago/api-client";
import type { ScreenName } from "../types";

interface TrackingScreenProps {
  onNavigate: (screen: ScreenName) => void;
  onNotificationsPress?: () => void;
}

const STEPS: { status: OrderStatus; title: string; subtitle: string; emoji: string }[] = [
  { status: "PENDING_KITCHEN", title: "Pedido Recibido", subtitle: "Confirmado en sucursal", emoji: "📋" },
  { status: "IN_PREPARATION", title: "En el Cazo y Pesaje", subtitle: "Maciza y costilla dorándose en cocina", emoji: "🍲" },
  { status: "READY_FOR_PICKUP", title: "Empacado y Listo", subtitle: "Esperando a que un repartidor tome tu orden", emoji: "📦" },
  { status: "OUT_FOR_DELIVERY", title: "Repartidor en Ruta", subtitle: "Un repartidor tomó tu pedido y va en camino", emoji: "🛵" },
  { status: "DELIVERED", title: "Entregado y Cobrado", subtitle: "¡A disfrutar tus carnitas!", emoji: "🎉" },
];

export function TrackingScreen({ onNavigate, onNotificationsPress }: TrackingScreenProps) {
  const { activeOrder, driverLocation } = useActiveOrder();
  const [showItems, setShowItems] = useState(false);

  // Si no hay orden en memoria, consultamos si el usuario tiene una comanda activa en el backend
  useEffect(() => {
    if (!activeOrder && authStorage.getTokens()) {
      api.orders
        .getMyHistory(1, 5)
        .then((res: any) => {
          const inProgress = res?.data?.find(
            (o: any) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
          );
          if (inProgress) {
            orderStore.setActiveOrder(inProgress);
          }
        })
        .catch(() => {});
    }
  }, [activeOrder]);

  // Si no hay pedido en camino, no muestra el mapa y muestra "No hay pedidos aún"
  if (!activeOrder || activeOrder.status === "DELIVERED" || activeOrder.status === "CANCELLED") {
    return (
      <View style={styles.container}>
        <Header
          onAddressPress={() => {}}
          onNotificationsPress={onNotificationsPress}
          onProfilePress={() => onNavigate("profile")}
        />

        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Text style={{ fontSize: 44 }}>🛵</Text>
          </View>
          <Text style={styles.emptyTitle}>No hay pedidos aún</Text>
          <Text style={styles.emptySubtitle}>
            Aquí podrás rastrear en tiempo real tu comanda, ver el avance en cocina y la ubicación en el mapa de tu repartidor cuando hagas un pedido.
          </Text>
          <TouchableOpacity
            style={styles.exploreMenuBtn}
            onPress={() => onNavigate("menu")}
            activeOpacity={0.85}
          >
            <Icons.Utensils size={18} color="#FFF" />
            <Text style={styles.exploreMenuBtnText}>Explorar el Menú del Cazo</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.historyBtn}
            onPress={() => onNavigate("history")}
            activeOpacity={0.7}
          >
            <Icons.Receipt size={16} color={Colors.blue} />
            <Text style={styles.historyBtnText}>Ver pedidos anteriores</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const order = activeOrder;

  const getStepIndex = (status: OrderStatus) => {
    switch (status) {
      case "PENDING_KITCHEN":
        return 0;
      case "IN_PREPARATION":
        return 1;
      case "READY_FOR_PICKUP":
        return 2;
      case "OUT_FOR_DELIVERY":
        return 3;
      case "DELIVERED":
        return 4;
      default:
        return 0;
    }
  };

  const currentStep = getStepIndex(order.status);
  const progressPercent = Math.min(100, Math.round(((currentStep + 1) / 5) * 100));

  const handleCall = () => {
    Alert.alert("Llamar al Repartidor", "¿Deseas llamar a Pablito Bautista? (Tel: 415-123-4567)", [
      { text: "Cancelar", style: "cancel" },
      { text: "Llamar", onPress: () => Linking.openURL("tel:4151234567") },
    ]);
  };

  const handleSupport = () => {
    Alert.alert("Chat de Soporte", "Conectando con atención a clientes BautistaGo vía WhatsApp...", [
      { text: "Entendido" },
    ]);
  };

  const isOutForDelivery = order.status === "OUT_FOR_DELIVERY";
  const isDelivered = order.status === "DELIVERED";

  const statusMeta = (() => {
    switch (order.status) {
      case "PENDING_KITCHEN":
        return {
          badge: "EN COCINA · RECIBIDO",
          title: "Tu pedido está en cocina",
          eta: "En preparación inicial · Esperando turno en el cazo",
        };
      case "IN_PREPARATION":
        return {
          badge: "EN PREPARACIÓN",
          title: "¡Estamos preparando tus carnitas!",
          eta: "Dorándose y pesándose en cocina · Listo pronto",
        };
      case "READY_FOR_PICKUP":
        return {
          badge: "LISTO · ESPERANDO REPARTIDOR",
          title: "¡Empacado y listo en barra!",
          eta: "Esperando a que un repartidor tome tu orden",
        };
      case "OUT_FOR_DELIVERY":
        return {
          badge: "EN REPARTO",
          title: "¡Tu pedido va en camino calientito!",
          eta: "El repartidor tomó tu orden y va hacia tu domicilio",
        };
      case "DELIVERED":
        return {
          badge: "ENTREGADO",
          title: "¡Pedido entregado!",
          eta: "Entregado en tu domicilio",
        };
      default:
        return {
          badge: "EN PREPARACIÓN",
          title: "Procesando tu pedido",
          eta: "En cocina",
        };
    }
  })();

  return (
    <View style={styles.container}>
      <Header
        onAddressPress={() => {}}
        onNotificationsPress={onNotificationsPress}
        onProfilePress={() => onNavigate("profile")}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Folio & Status Top Card */}
        <View style={styles.folioCard}>
          <View style={styles.folioHeaderRow}>
            <View style={styles.folioTag}>
              <Icons.Receipt size={14} color={Colors.blue} />
              <Text style={styles.folioTagText}>FOLIO #{order.orderNumber}</Text>
            </View>
            <View style={[styles.routeTag, isOutForDelivery && { backgroundColor: "#DCFCE7" }]}>
              <View style={[styles.routeDot, isOutForDelivery && { backgroundColor: Colors.emerald }]} />
              <Text style={[styles.routeTagText, isOutForDelivery && { color: Colors.emerald }]}>
                {statusMeta.badge}
              </Text>
            </View>
          </View>

          <Text style={styles.folioTitle}>{statusMeta.title}</Text>

          <View style={styles.etaRow}>
            <Text style={{ fontSize: 18 }}>{isOutForDelivery ? "🛵" : "🍲"}</Text>
            <Text style={styles.etaText}>{statusMeta.eta}</Text>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
          </View>
        </View>

        {/* Mapa Estilo Apple Maps (iOS): visible hasta que el repartidor tome la orden */}
        {(isOutForDelivery || isDelivered) && (() => {
          const parsedLat = Number(order.deliveryLat);
          const parsedLng = Number(order.deliveryLng);
          return (
            <RouteMap
              originLat={BAUTISTAGO_ORIGIN.lat}
              originLng={BAUTISTAGO_ORIGIN.lng}
              originAddress={BAUTISTAGO_ORIGIN.address}
              destLat={order.deliveryLat != null && Number.isFinite(parsedLat) ? parsedLat : undefined}
              destLng={order.deliveryLng != null && Number.isFinite(parsedLng) ? parsedLng : undefined}
              destAddress={order.deliveryAddress || "Dirección de entrega"}
              driverLat={driverLocation?.latitude}
              driverLng={driverLocation?.longitude}
              driverSpeed={driverLocation?.speed}
              orderStatus={order.status}
            />
          );
        })()}

        {/* Tarjeta del Repartidor: solo cuando un repartidor ya tomó la orden (en reparto) */}
        {isOutForDelivery || isDelivered ? (
          <View style={styles.driverCard}>
            <View style={styles.driverProfileRow}>
              <View style={styles.driverAvatarCircle}>
                <Text style={{ fontSize: 32 }}>🛵🐷</Text>
              </View>

              <View style={styles.driverInfo}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={styles.driverName}>Repartidor BautistaGo</Text>
                  <View style={styles.officialBadge}>
                    <Text style={styles.officialBadgeText}>En Ruta</Text>
                  </View>
                </View>
                <Text style={styles.driverTagline}>"Tu pedido ya salió de cocina"</Text>
                <Text style={styles.driverVehicle}>Caja térmica · Entrega directa</Text>
              </View>
            </View>

            <View style={styles.driverActionsRow}>
              <TouchableOpacity style={styles.callButton} onPress={handleCall} activeOpacity={0.8}>
                <Icons.Phone size={16} color={Colors.blue} />
                <Text style={styles.callButtonText}>Llamar</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.chatButton} onPress={handleSupport} activeOpacity={0.8}>
                <Icons.Chat size={16} color="#FFF" />
                <Text style={styles.chatButtonText}>Chat de Soporte</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.driverCard}>
            <View style={styles.driverProfileRow}>
              <View style={[styles.driverAvatarCircle, { backgroundColor: "#FEF3C7" }]}>
                <Text style={{ fontSize: 30 }}>🍲</Text>
              </View>
              <View style={styles.driverInfo}>
                <Text style={styles.driverName}>
                  {order.status === "READY_FOR_PICKUP"
                    ? "Buscando repartidor disponible"
                    : "Preparando en cocina"}
                </Text>
                <Text style={styles.driverVehicle}>
                  {order.status === "READY_FOR_PICKUP"
                    ? "Tu pedido está listo y empacado. En cuanto un repartidor lo tome cambiará a En Reparto."
                    : "Tu pedido está en cocina. Pasará a reparto hasta que quede listo y lo tome un repartidor."}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Estado de tu Comanda (Timeline 5 Pasos) */}
        <View style={styles.timelineCard}>
          <View style={styles.timelineHeader}>
            <Text style={styles.timelineTitle}>Estado de tu Comanda</Text>
            <Text style={styles.timelineStepCounter}>Paso {currentStep + 1} de 5</Text>
          </View>

          <View style={styles.timelineList}>
            {STEPS.map((step, index) => {
              const isPast = index < currentStep;
              const isCurrent = index === currentStep;

              return (
                <View key={step.status} style={styles.timelineItem}>
                  {/* Conector vertical */}
                  {index < STEPS.length - 1 && (
                    <View style={[styles.timelineLine, isPast && styles.timelineLineDone]} />
                  )}

                  <View
                    style={[
                      styles.timelineDot,
                      isPast && styles.timelineDotDone,
                      isCurrent && styles.timelineDotCurrent,
                    ]}
                  >
                    {isPast ? (
                      <Icons.Check size={12} color="#FFF" />
                    ) : isCurrent ? (
                      <Text style={{ fontSize: 12 }}>{step.emoji}</Text>
                    ) : (
                      <View style={styles.timelineDotFuture} />
                    )}
                  </View>

                  <View style={styles.timelineTextCol}>
                    <Text
                      style={[
                        styles.timelineStepTitle,
                        (isPast || isCurrent) && styles.timelineStepTitleActive,
                      ]}
                    >
                      {step.title}
                    </Text>
                    <Text style={styles.timelineStepSub}>{step.subtitle}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Desglose de Pago en Efectivo */}
        <View style={styles.paymentCard}>
          <View style={styles.paymentHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Icons.Cash size={20} />
              <Text style={styles.paymentTitle}>Pago en Efectivo</Text>
            </View>
            <Text style={styles.paymentAmount}>{formatMoney(order.total)}</Text>
          </View>

          <View style={styles.paymentBreakdown}>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Dirección de entrega:</Text>
              <Text style={[styles.paymentVal, { maxWidth: "60%", textAlign: "right" }]} numberOfLines={2}>
                {order.deliveryAddress || "Entrega a domicilio"}
              </Text>
            </View>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Total a pagar al recibir:</Text>
              <Text style={[styles.paymentVal, { color: Colors.blue }]}>{formatMoney(order.total)} MXN</Text>
            </View>
          </View>

          <View style={styles.paymentNote}>
            <Text style={{ fontSize: 14 }}>💡</Text>
            <Text style={styles.paymentNoteText}>
              El repartidor lleva feria exacta en monedas y billetes para agilizar tu entrega en puerta.
            </Text>
          </View>
        </View>

        {/* Acordeón de Productos */}
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => setShowItems(!showItems)}
          activeOpacity={0.8}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icons.Bag size={16} color={Colors.blue} />
            <Text style={styles.accordionTitle}>Ver {order.items.length} productos de la comanda</Text>
          </View>
          <Text style={styles.accordionArrow}>{showItems ? "▲" : "▼"}</Text>
        </TouchableOpacity>

        {showItems && (
          <View style={styles.accordionBody}>
            {order.items.map((it, idx) => (
              <View key={idx} style={styles.accordionItemRow}>
                <Text style={styles.accordionItemName}>
                  {it.quantity}x {it.notes || "Carnitas Bautista"}
                </Text>
                <Text style={styles.accordionItemPrice}>{formatMoney(it.subtotal)}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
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
    gap: 14,
  },
  folioCard: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  folioHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  folioTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.blueLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  folioTagText: {
    fontSize: 11,
    fontWeight: "900",
    color: Colors.blue,
  },
  routeTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.goldLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  routeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.gold,
  },
  routeTagText: {
    fontSize: 10,
    fontWeight: "900",
    color: Colors.gold,
  },
  folioTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: Colors.text,
    marginBottom: 6,
  },
  etaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  etaText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: Colors.borderLight,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: Colors.blue,
    borderRadius: 4,
  },
  mapCard: {
    backgroundColor: "#E2E8F0",
    borderRadius: 18,
    height: 230,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mapCanvas: {
    flex: 1,
    backgroundColor: "#EDF2F7",
    position: "relative",
  },
  mapRoadH1: {
    position: "absolute",
    top: 60,
    left: 0,
    right: 0,
    height: 18,
    backgroundColor: "#CBD5E1",
  },
  mapRoadH2: {
    position: "absolute",
    top: 140,
    left: 0,
    right: 0,
    height: 22,
    backgroundColor: "#CBD5E1",
  },
  mapRoadV1: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 80,
    width: 18,
    backgroundColor: "#CBD5E1",
  },
  mapRoadV2: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 90,
    width: 22,
    backgroundColor: "#CBD5E1",
  },
  markerOrigin: {
    position: "absolute",
    top: 30,
    left: 20,
    alignItems: "center",
  },
  markerOriginCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFF",
  },
  markerLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.text,
    marginTop: 2,
  },
  markerDriver: {
    position: "absolute",
    top: 110,
    left: 140,
    alignItems: "center",
  },
  driverCallout: {
    backgroundColor: Colors.blue,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginBottom: 4,
  },
  driverCalloutText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "900",
  },
  driverIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: Colors.gold,
  },
  markerDest: {
    position: "absolute",
    bottom: 30,
    right: 30,
    alignItems: "center",
  },
  destCallout: {
    backgroundColor: Colors.card,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  destCalloutText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.text,
  },
  destCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.blue,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFF",
  },
  telemetryBadge: {
    position: "absolute",
    bottom: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFF",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  telemetryText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.text,
  },
  driverCard: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  driverProfileRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginBottom: 14,
  },
  driverAvatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.goldLight,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: Colors.gold,
  },
  driverInfo: {
    flex: 1,
  },
  driverName: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.text,
  },
  officialBadge: {
    backgroundColor: Colors.blueLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  officialBadgeText: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.blue,
  },
  driverTagline: {
    fontSize: 11,
    fontStyle: "italic",
    color: Colors.textSecondary,
    marginTop: 1,
  },
  driverVehicle: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  driverActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  callButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.background,
    borderWidth: 1.5,
    borderColor: Colors.blue,
    borderRadius: 12,
    paddingVertical: 10,
  },
  callButtonText: {
    color: Colors.blue,
    fontWeight: "800",
    fontSize: 13,
  },
  chatButton: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.blue,
    borderRadius: 12,
    paddingVertical: 10,
  },
  chatButtonText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 13,
  },
  cazoGuaranteeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFBEB",
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  cazoGuaranteeText: {
    flex: 1,
    fontSize: 11,
    color: "#92400E",
    lineHeight: 15,
  },
  timelineCard: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  timelineHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  timelineTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.text,
  },
  timelineStepCounter: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.blue,
  },
  timelineList: {
    paddingLeft: 4,
  },
  timelineItem: {
    flexDirection: "row",
    gap: 12,
    minHeight: 52,
    position: "relative",
  },
  timelineLine: {
    position: "absolute",
    top: 22,
    left: 11,
    bottom: -6,
    width: 2,
    backgroundColor: Colors.border,
  },
  timelineLineDone: {
    backgroundColor: Colors.emerald,
  },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  timelineDotDone: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  timelineDotCurrent: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  timelineDotFuture: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  timelineTextCol: {
    flex: 1,
    paddingBottom: 14,
  },
  timelineStepTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textMuted,
  },
  timelineStepTitleActive: {
    color: Colors.text,
    fontWeight: "900",
  },
  timelineStepSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  paymentCard: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  paymentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  paymentTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: Colors.text,
  },
  paymentAmount: {
    fontSize: 18,
    fontWeight: "900",
    color: Colors.primary,
  },
  paymentBreakdown: {
    gap: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  paymentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  paymentLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  paymentVal: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.text,
  },
  paymentNote: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
    alignItems: "center",
  },
  paymentNoteText: {
    fontSize: 11,
    color: Colors.textMuted,
    flex: 1,
    lineHeight: 15,
  },
  accordionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: Colors.card,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  accordionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.blue,
  },
  accordionArrow: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  accordionBody: {
    backgroundColor: Colors.card,
    padding: 14,
    borderRadius: 14,
    marginTop: -8,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  accordionItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  accordionItemName: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.text,
  },
  accordionItemPrice: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  emptyIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: Colors.border,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: Colors.text,
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
    maxWidth: 320,
  },
  exploreMenuBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    width: "100%",
    maxWidth: 280,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  exploreMenuBtnText: {
    color: "#FFF",
    fontSize: 15,
    fontWeight: "800",
  },
  historyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  historyBtnText: {
    color: Colors.blue,
    fontSize: 13,
    fontWeight: "700",
  },
});
