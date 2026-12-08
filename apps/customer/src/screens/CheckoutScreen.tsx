import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { Colors, formatMoney } from "@bautistago/ui";
import { Icons } from "../components/Icons";
import { AddressPickerMap } from "../components/AddressPickerMap";
import { useCart } from "../store/cart";
import { orderStore } from "../store/order";
import { notificationStore } from "../store/notifications";
import { api, authStorage } from "../services/api";
import { geocodeAddress, reverseGeocode } from "@bautistago/geo";
import type { ScreenName } from "../types";

interface CheckoutScreenProps {
  onBack: () => void;
  onOrderPlaced: () => void;
  onNavigate?: (screen: ScreenName) => void;
}

const ADDRESS_STORAGE_KEY = "bautistago-customer-address";

function readSavedAddress(): string {
  try {
    if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
      return window.localStorage.getItem(ADDRESS_STORAGE_KEY) || "";
    }
  } catch {
    // ignorar
  }
  return "";
}

function saveAddress(addr: string): void {
  try {
    if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
      window.localStorage.setItem(ADDRESS_STORAGE_KEY, addr);
    }
  } catch {
    // ignorar
  }
}

const DEFAULT_SMA_PIN = { latitude: 20.9145, longitude: -100.7452 };

export function CheckoutScreen({ onBack, onOrderPlaced, onNavigate }: CheckoutScreenProps) {
  const { items, subtotal, deliveryFee, total, updateQuantity, removeItem, clear } = useCart();
  const [address, setAddress] = useState(() => readSavedAddress());
  const [addressError, setAddressError] = useState<string | null>(null);
  const [pinCoords, setPinCoords] = useState<{ latitude: number; longitude: number }>(
    DEFAULT_SMA_PIN
  );
  const [hasCustomPin, setHasCustomPin] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const skipNextGeocodeRef = useRef(false);
  const reverseSeqRef = useRef(0);
  const [instructions, setInstructions] = useState("");
  const [cashTendered, setCashTendered] = useState<number>(500);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Al escribir la dirección a mano, mover el pin en el mini-mapa con debounce
  useEffect(() => {
    const trimmed = address.trim();
    if (trimmed.length < 6) return;
    if (skipNextGeocodeRef.current) {
      skipNextGeocodeRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      geocodeAddress(trimmed)
        .then((coords) => {
          setPinCoords(coords);
          setHasCustomPin(true);
        })
        .catch(() => {});
    }, 750);
    return () => clearTimeout(timer);
  }, [address]);

  const handleUseCurrentLocation = () => {
    setGpsError(null);
    if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("La geolocalización no está disponible en este navegador.");
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setPinCoords({ latitude: lat, longitude: lng });
        setHasCustomPin(true);

        const resolvedAddress = await reverseGeocode(lat, lng);
        if (resolvedAddress) {
          skipNextGeocodeRef.current = true;
          setAddress(resolvedAddress);
          saveAddress(resolvedAddress);
          setAddressError(null);
        }
        setLocatingGps(false);
      },
      (err) => {
        setLocatingGps(false);
        if (err.code === 1) {
          setGpsError("Permiso de ubicación denegado. Puedes mover el pin rojo manualmente en el mapa.");
        } else {
          setGpsError("No se pudo obtener tu ubicación actual. Mueve el pin manualmente en el mapa.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const handlePinMoved = async (coords: { latitude: number; longitude: number }) => {
    setPinCoords(coords);
    setHasCustomPin(true);
    const seq = ++reverseSeqRef.current;
    const resolvedAddress = await reverseGeocode(coords.latitude, coords.longitude);
    if (seq !== reverseSeqRef.current || !resolvedAddress) return;
    skipNextGeocodeRef.current = true;
    setAddress(resolvedAddress);
    saveAddress(resolvedAddress);
    setAddressError(null);
  };

  // Si no hay productos en el carrito, se cierra la pantalla del carrito automáticamente
  useEffect(() => {
    if (items.length === 0) {
      onBack();
    }
  }, [items.length, onBack]);

  // Calcula billetes sugeridos
  const presets = [
    Math.ceil(total / 100) * 100,
    Math.ceil(total / 100) * 100 + 100,
    1000,
  ].filter((val, idx, arr) => arr.indexOf(val) === idx && val >= total);

  const changeDue = Math.max(0, cashTendered - total);

  const handleConfirmOrder = async () => {
    if (items.length === 0) {
      Alert.alert("Canasta vacía", "No hay productos en el carrito para realizar una compra.");
      onBack();
      return;
    }

    if (!authStorage.getTokens() || !authStorage.getUser()) {
      Alert.alert(
        "Inicio de sesión obligatorio",
        "Debes iniciar sesión o registrarte con tu cuenta para confirmar tu pedido.",
        [
          {
            text: "Ir a Mi Perfil",
            onPress: () => onNavigate?.("profile"),
          },
        ]
      );
      return;
    }

    const trimmedAddress = address.trim();
    if (trimmedAddress.length < 6) {
      setAddressError("Ingresa tu dirección de entrega completa (calle, número y colonia).");
      Alert.alert(
        "Dirección requerida",
        "Por favor ingresa tu dirección completa de entrega antes de confirmar el pedido."
      );
      return;
    }

    setAddressError(null);
    saveAddress(trimmedAddress);
    setIsSubmitting(true);
    try {
      let deliveryLat = pinCoords.latitude;
      let deliveryLng = pinCoords.longitude;
      if (!hasCustomPin) {
        const geo = await geocodeAddress(trimmedAddress);
        deliveryLat = geo.latitude;
        deliveryLng = geo.longitude;
      }

      const orderPayload = {
        orderType: "DELIVERY" as const,
        deliveryAddress: trimmedAddress,
        deliveryLat,
        deliveryLng,
        deliveryFee: deliveryFee,
        notes: instructions?.trim() || undefined,
        items: items.map((it) => ({
          productId: it.product.id,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          pricingTypeSnapshot: it.product.pricingType,
          notes: it.customization?.notes?.trim() || undefined,
        })),
      };

      const createdOrder = await api.orders.create(orderPayload);
      orderStore.setActiveOrder(createdOrder);
      notificationStore.pushStatusChange(
        "PENDING_KITCHEN",
        createdOrder.id,
        createdOrder.orderNumber
      );
      clear();
      onOrderPlaced();
    } catch (err: any) {
      console.error("Error al crear pedido", err);
      Alert.alert(
        "No se pudo completar el pedido",
        err?.message || "Verifica tu conexión con el servidor BautistaGo."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
          <Icons.Back size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout Entrega</Text>
        <View style={styles.avatarMini}>
          <Text style={{ fontSize: 16 }}>🛵</Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Banner BautistaGo Directo */}
        <View style={styles.directBanner}>
          <View style={styles.directLeft}>
            <View style={styles.directIconCircle}>
              <Icons.Motorcycle size={16} color="#FFF" />
            </View>
            <View>
              <Text style={styles.directTitle}>BAUTISTAGO DIRECTO</Text>
              <Text style={styles.directSub}>Repartidor propio con caja térmica</Text>
            </View>
          </View>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>En vivo</Text>
          </View>
        </View>

        {/* Tarjeta Entrega a Domicilio (Dirección Editable) */}
        <View style={[styles.deliveryCard, addressError && styles.deliveryCardError]}>
          <View style={styles.deliveryHeaderRow}>
            <View style={styles.deliveryTitleRow}>
              <View style={styles.pinCircle}>
                <Icons.Pin size={16} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.deliveryTypeLabel}>DIRECCIÓN DE ENTREGA A DOMICILIO</Text>
                <Text style={styles.deliverySubHint}>
                  Escribe la calle, número exterior/interior y colonia donde recibirás tu pedido.
                </Text>
              </View>
            </View>
          </View>

          <TextInput
            style={[styles.addressInput, addressError && styles.addressInputError]}
            value={address}
            onChangeText={(text) => {
              setAddress(text);
              if (addressError) setAddressError(null);
              saveAddress(text);
            }}
            placeholder="Ej. Calle Hidalgo #45, Centro, San Miguel de Allende"
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={2}
          />

          {addressError ? (
            <Text style={styles.addressErrorText}>{addressError}</Text>
          ) : null}

          {/* Botón Usar mi ubicación actual */}
          <TouchableOpacity
            style={styles.gpsBtn}
            onPress={handleUseCurrentLocation}
            disabled={locatingGps}
            activeOpacity={0.8}
          >
            {locatingGps ? (
              <ActivityIndicator size="small" color={Colors.blue} />
            ) : (
              <Icons.Pin size={15} color={Colors.blue} />
            )}
            <Text style={styles.gpsBtnText}>
              {locatingGps ? "Obteniendo ubicación GPS..." : "Usar mi ubicación actual"}
            </Text>
          </TouchableOpacity>

          {gpsError ? <Text style={styles.gpsErrorText}>{gpsError}</Text> : null}

          {/* Mini-mapa con pin arrastrable */}
          <AddressPickerMap
            latitude={pinCoords.latitude}
            longitude={pinCoords.longitude}
            onLocationChange={handlePinMoved}
          />
        </View>

        {/* Resumen del Pedido */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icons.Bag size={18} color={Colors.text} />
              <Text style={styles.sectionTitle}>Resumen del Pedido</Text>
            </View>
            <View style={styles.itemCountBadge}>
              <Text style={styles.itemCountText}>{items.length} productos</Text>
            </View>
          </View>

          {items.map((it) => (
            <View key={it.id} style={styles.cartItemRow}>
              <View style={styles.itemImageThumb}>
                <Text style={{ fontSize: 24 }}>
                  {it.product.name.toLowerCase().includes("taco")
                    ? "🌮"
                    : it.product.name.toLowerCase().includes("chicharrón")
                    ? "🥓"
                    : "🍲"}
                </Text>
              </View>

              <View style={styles.itemDetails}>
                <View style={styles.itemTitleRow}>
                  <Text style={styles.itemName}>{it.product.name}</Text>
                  <TouchableOpacity onPress={() => removeItem(it.id)}>
                    <Icons.Trash size={16} />
                  </TouchableOpacity>
                </View>

                {it.customization?.notes ? (
                  <Text style={styles.itemCustomization} numberOfLines={1}>
                    {it.customization.notes}
                  </Text>
                ) : null}

                <View style={styles.itemPriceQtyRow}>
                  <Text style={styles.itemPrice}>{formatMoney(it.subtotal)}</Text>
                  <View style={styles.qtyControl}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => updateQuantity(it.id, it.grams ? -0.25 : -1)}
                    >
                      <Text style={styles.qtyBtnText}>−</Text>
                    </TouchableOpacity>
                    <Text style={styles.qtyValue}>
                      {it.grams ? `${it.grams}g` : it.quantity}
                    </Text>
                    <TouchableOpacity
                      style={[styles.qtyBtn, styles.qtyBtnPlus]}
                      onPress={() => updateQuantity(it.id, it.grams ? 0.25 : 1)}
                    >
                      <Text style={[styles.qtyBtnText, { color: "#FFF" }]}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>

        {/* Desglose Transparente */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>DESGLOSE TRANSPARENTE</Text>
            <View style={styles.transparentBadge}>
              <Icons.Check size={10} color={Colors.blue} />
              <Text style={styles.transparentBadgeText}>Sin comisiones ocultas</Text>
            </View>
          </View>

          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Subtotal de alimentos</Text>
            <Text style={styles.breakdownValue}>{formatMoney(subtotal)}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>
              Envío BautistaGo <Text style={styles.propioTag}>Propio</Text>
            </Text>
            <Text style={styles.breakdownValue}>{formatMoney(deliveryFee)}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Empaque térmico grado alimenticio</Text>
            <Text style={[styles.breakdownValue, { color: Colors.emerald, fontWeight: "800" }]}>
              Gratis ($0.00)
            </Text>
          </View>

          <View style={styles.totalRow}>
            <View>
              <Text style={styles.totalLabel}>TOTAL A PAGAR</Text>
              <Text style={styles.totalSub}>IVA incluido · Pago contra entrega</Text>
            </View>
            <Text style={styles.totalValue}>{formatMoney(total)}</Text>
          </View>
        </View>

        {/* Pago en Efectivo y Cambio */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icons.Cash size={20} />
              <View>
                <Text style={styles.sectionTitle}>Pago en Efectivo</Text>
                <Text style={styles.cashSub}>Contra Entrega en tu puerta</Text>
              </View>
            </View>
            <View style={styles.recBadge}>
              <Text style={styles.recBadgeText}>✓ Recomendado</Text>
            </View>
          </View>

          <Text style={styles.cashQuestion}>
            ¿Con cuánto vas a pagar? Para que el repartidor lleve tu cambio exacto y seguro.
          </Text>

          <View style={styles.presetsRow}>
            {presets.map((amount) => {
              const isSelected = cashTendered === amount;
              return (
                <TouchableOpacity
                  key={amount}
                  style={[styles.presetBill, isSelected && styles.presetBillActive]}
                  onPress={() => setCashTendered(amount)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.presetBillText, isSelected && styles.presetBillTextActive]}>
                    ${amount}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              style={[styles.presetBill, cashTendered === total && styles.presetBillActive]}
              onPress={() => setCashTendered(total)}
              activeOpacity={0.8}
            >
              <Text style={[styles.presetBillText, cashTendered === total && styles.presetBillTextActive]}>
                Exacto
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.changeDisplayBox}>
            <View style={styles.billInputBox}>
              <Text style={styles.currencySymbol}>$</Text>
              <TextInput
                style={styles.billInput}
                keyboardType="numeric"
                value={String(cashTendered)}
                onChangeText={(val) => setCashTendered(Number(val) || 0)}
              />
            </View>
            <View style={styles.changeDueBox}>
              <Text style={styles.changeDueLabel}>TU CAMBIO</Text>
              <Text style={styles.changeDueValue}>{formatMoney(changeDue)}</Text>
            </View>
          </View>
        </View>

        {/* Instrucciones para el repartidor */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Referencias o instrucciones de entrega</Text>
          <TextInput
            style={styles.instructionsInput}
            value={instructions}
            onChangeText={setInstructions}
            placeholder="Ej. Portón café, tocar timbre o llamar al llegar (opcional)"
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={2}
          />
        </View>

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Botón Rojo Confirmar */}
      <View style={styles.checkoutFooter}>
        <TouchableOpacity
          style={[styles.confirmBtn, (items.length === 0 || isSubmitting) && { opacity: 0.5 }]}
          onPress={handleConfirmOrder}
          disabled={items.length === 0 || isSubmitting}
          activeOpacity={0.9}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Icons.Lock size={16} />
              <Text style={styles.confirmBtnText}>
                Confirmar Pedido BautistaGo • {formatMoney(total)}
              </Text>
              <Icons.ArrowRight size={16} color="#FFF" />
            </>
          )}
        </TouchableOpacity>

        <View style={styles.securitySub}>
          <Icons.Shield size={12} color={Colors.blue} />
          <Text style={styles.securitySubText}>Pagas al recibir en tus manos · Cero riesgo</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.text,
  },
  avatarMini: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  directBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#EFF6FF",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  directLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  directIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  directTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: Colors.blue,
  },
  directSub: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.emerald,
  },
  liveText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.blue,
  },
  deliveryCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  deliveryCardError: {
    borderColor: Colors.primary,
  },
  deliverySubHint: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 15,
  },
  addressInput: {
    marginTop: 10,
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: "700",
    color: Colors.text,
    borderWidth: 1.5,
    borderColor: Colors.border,
    minHeight: 54,
    textAlignVertical: "top",
  },
  addressInputError: {
    borderColor: Colors.primary,
    backgroundColor: "#FEF2F2",
  },
  addressErrorText: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: "700",
    color: Colors.primary,
  },
  gpsBtn: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.blueLight,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  gpsBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.blue,
  },
  gpsErrorText: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: "600",
    color: "#B45309",
  },
  deliveryHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  deliveryTitleRow: {
    flexDirection: "row",
    gap: 10,
    flex: 1,
  },
  pinCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  deliveryTypeLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  deliveryAddressText: {
    fontSize: 14,
    fontWeight: "900",
    color: Colors.text,
    marginTop: 2,
    lineHeight: 18,
  },
  etaBadge: {
    backgroundColor: Colors.goldLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  etaText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.gold,
  },
  potNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFBEB",
    padding: 10,
    borderRadius: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  potNoticeText: {
    fontSize: 11,
    color: "#92400E",
    flex: 1,
  },
  sectionCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: Colors.text,
  },
  itemCountBadge: {
    backgroundColor: Colors.background,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  itemCountText: {
    fontSize: 10,
    fontWeight: "700",
    color: Colors.textMuted,
  },
  cartItemRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  itemImageThumb: {
    width: 50,
    height: 50,
    borderRadius: 10,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  itemDetails: {
    flex: 1,
  },
  itemTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  itemName: {
    fontSize: 14,
    fontWeight: "800",
    color: Colors.text,
  },
  itemCustomization: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  itemPriceQtyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 6,
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: "900",
    color: Colors.blue,
  },
  qtyControl: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qtyBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  qtyBtnPlus: {
    backgroundColor: Colors.blue,
    borderRadius: 6,
  },
  qtyBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: Colors.text,
  },
  qtyValue: {
    fontSize: 12,
    fontWeight: "800",
    paddingHorizontal: 8,
  },
  transparentBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.blueLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  transparentBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: Colors.blue,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  breakdownLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  propioTag: {
    fontSize: 10,
    color: Colors.blue,
    fontWeight: "800",
  },
  breakdownValue: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.text,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: "900",
    color: Colors.text,
  },
  totalSub: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  totalValue: {
    fontSize: 22,
    fontWeight: "900",
    color: Colors.text,
  },
  cashSub: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  recBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  recBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.primary,
  },
  cashQuestion: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 10,
    lineHeight: 15,
  },
  presetsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  presetBill: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetBillActive: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blue,
  },
  presetBillText: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.text,
  },
  presetBillTextActive: {
    color: "#FFF",
  },
  changeDisplayBox: {
    flexDirection: "row",
    gap: 10,
  },
  billInputBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    height: 48,
  },
  currencySymbol: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.textSecondary,
    marginRight: 4,
  },
  billInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "800",
    color: Colors.text,
  },
  changeDueBox: {
    flex: 1.2,
    backgroundColor: Colors.blueLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "flex-end",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  changeDueLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.blue,
    letterSpacing: 0.5,
  },
  changeDueValue: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.blue,
  },
  instructionsInput: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 6,
  },
  guaranteeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFBEB",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  guaranteeText: {
    flex: 1,
    fontSize: 11,
    color: "#92400E",
    lineHeight: 16,
  },
  checkoutFooter: {
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: 16,
    gap: 8,
  },
  confirmBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    gap: 8,
  },
  confirmBtnText: {
    color: "#FFF",
    fontWeight: "900",
    fontSize: 14,
  },
  securitySub: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  securitySubText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: "600",
  },
});
