import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
} from "react-native";
import { Colors, formatMoney, formatWeight } from "@bautistago/ui";
import { Icons } from "../components/Icons";
import { ProductImage } from "../components/ProductImage";
import { useCart } from "../store/cart";
import type { Product } from "@bautistago/api-client";

interface ProductDetailModalProps {
  product: Product;
  onClose: () => void;
  onAdded: () => void;
  isCarnitasExhausted?: boolean;
}

const PRESET_WEIGHTS = [
  { label: "1/4 kg", grams: 250 },
  { label: "1/2 kg", grams: 500 },
  { label: "3/4 kg", grams: 750 },
  { label: "1 kg", grams: 1000 },
  { label: "1.5 kg", grams: 1500 },
  { label: "2 kg", grams: 2000 },
];

const ALL_COMPLEMENTS = [
  { id: "tortillas", emoji: "🫓", title: "Tortillas de comal calientitas", desc: "Medio kilo de maíz nixtamalizado" },
  { id: "limones", emoji: "🍋", title: "Limones colima con jugo", desc: "6 piezas rebanadas" },
  { id: "salsa_verde", emoji: "🥑", title: "Salsa Verde de Aguacate (Cremosa)", desc: "Poco picante, con cilantro" },
  { id: "salsa_roja", emoji: "🌶️", title: "Salsa Roja Tatemada (Molcajete)", desc: "Picosa tradicional al comal" },
  { id: "cebolla_cilantro", emoji: "🧅", title: "Cebolla y Cilantro picados", desc: "Frescura para tus carnitas" },
];

export function ProductDetailModal({ product, onClose, onAdded, isCarnitasExhausted }: ProductDetailModalProps) {
  const { addItem } = useCart();
  const nameLower = product.name.toLowerCase();
  const isWeight = product.pricingType === "BY_WEIGHT_KG" || product.pricingType === "BY_WEIGHT_G";
  const isTaco = nameLower.includes("taco");
  const isTorta = nameLower.includes("torta");
  const isGordita = nameLower.includes("gordita");
  const isCarnitasProduct = nameLower.includes("carnitas");

  // Regla: si no hay carnitas, no se venden tacos, gorditas, tortas ni kilos de carnitas
  const isOutOfStock =
    product.isAvailable === false || (isCarnitasExhausted && isCarnitasProduct);

  // Regla: si es gordita, taco o torta, NO permitir tortillas como complemento
  const isSinglePortion = isTaco || isTorta || isGordita;

  const availableComplements = ALL_COMPLEMENTS.filter((c) => {
    if (isSinglePortion && c.id === "tortillas") return false;
    return true;
  });

  const [orderMode, setOrderMode] = useState<"weight" | "tacos">(isWeight ? "weight" : "tacos");
  const [selectedGrams, setSelectedGrams] = useState(500);
  const [tacoPieces, setTacoPieces] = useState(isTaco ? 3 : 1);
  const [cuerito, setCuerito] = useState<"con_cuerito" | "sin_cuerito">("con_cuerito");
  const [coccion, setCoccion] = useState<"jugosa" | "bien_doradita">("jugosa");
  const [selectedComplements, setSelectedComplements] = useState<string[]>(
    isSinglePortion
      ? ["limones", "salsa_verde", "salsa_roja", "cebolla_cilantro"]
      : ["tortillas", "limones", "salsa_verde", "salsa_roja", "cebolla_cilantro"]
  );
  const [notes, setNotes] = useState("");

  // Cálculo del precio exacto
  const basePrice = Number(product.price);
  const calculatedPrice = isWeight
    ? (product.pricingType === "BY_WEIGHT_G"
        ? Number((basePrice * selectedGrams).toFixed(2))
        : Number(((basePrice / 1000) * selectedGrams).toFixed(2)))
    : Number((basePrice * tacoPieces).toFixed(2));

  const toggleComplement = (id: string) => {
    if (isSinglePortion && id === "tortillas") return; // Bloqueo: no tortillas en taco, torta ni gordita
    if (selectedComplements.includes(id)) {
      setSelectedComplements(selectedComplements.filter((c) => c !== id));
    } else {
      setSelectedComplements([...selectedComplements, id]);
    }
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return; // Bloquear si no hay carnitas / stock

    const qty = isWeight
      ? (product.pricingType === "BY_WEIGHT_KG" ? selectedGrams / 1000 : selectedGrams)
      : tacoPieces;
    const finalNotes = [
      cuerito === "con_cuerito" ? "Con cuerito" : "Sin cuerito",
      coccion === "jugosa" ? "Jugosa" : "Bien doradita",
      notes.trim() ? `Nota: ${notes.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    // Asegurar que nunca viaje 'tortillas' para tacos/tortas/gorditas
    const sanitizedComplements = isSinglePortion
      ? selectedComplements.filter((c) => c !== "tortillas")
      : selectedComplements;

    addItem({
      product,
      quantity: qty,
      grams: isWeight ? selectedGrams : undefined,
      unitPrice: basePrice,
      subtotal: calculatedPrice,
      customization: {
        proportion: cuerito,
        cooking: coccion,
        complements: sanitizedComplements,
        notes: finalNotes,
      },
    });

    onAdded();
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header Modal */}
      <View style={styles.modalHeader}>
        <TouchableOpacity style={styles.backButton} onPress={onClose} activeOpacity={0.7}>
          <Icons.Back size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalle Producto</Text>
        <View style={styles.avatarMini}>
          <Text style={{ fontSize: 16 }}>🐷</Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Visual Card */}
        <View style={styles.heroVisual}>
          <ProductImage
            imageUrl={product.imageUrl}
            fallbackEmoji={isTaco ? "🌮" : isTorta ? "🥪" : isGordita ? "🫓" : "🍲🥓"}
            imageStyle={styles.heroImage}
            emojiStyle={styles.heroEmojiLarge}
          />

          <View style={styles.heroTagsRow}>
            <View style={styles.heroTagFresh}>
              <Icons.Fire size={12} color="#FFF" />
              <Text style={styles.heroTagFreshText}>Recién salidas del cazo</Text>
            </View>
            <View style={styles.heroTagRating}>
              <Icons.Star size={12} color={Colors.gold} />
              <Text style={styles.heroTagRatingText}>4.9 (328)</Text>
            </View>
          </View>

          <View style={styles.heroActiveTag}>
            <Icons.Pot size={14} color="#FFF" />
            <Text style={styles.heroActiveTagText}>Cazo activo · 15 min</Text>
          </View>
        </View>

        {/* Título y Descripción */}
        <View style={styles.infoSection}>
          <Text style={styles.productTitle}>{product.name}</Text>
          <Text style={styles.productSubtitle}>Maciza, Costilla dorada, Cuerito y Buche tierno</Text>
          <Text style={styles.productDescription}>{product.description}</Text>
        </View>

        {/* Segmented Selector: Solo si el producto es configurable entre peso y porciones */}
        {isWeight && (
          <View style={styles.segmentedContainer}>
            <TouchableOpacity
              style={[styles.segmentBtn, orderMode === "weight" && styles.segmentBtnActive]}
              onPress={() => setOrderMode("weight")}
              activeOpacity={0.8}
            >
              <Text style={[styles.segmentText, orderMode === "weight" && styles.segmentTextActive]}>
                ⚖️ Por Kilo / Gramos
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segmentBtn, orderMode === "tacos" && styles.segmentBtnActive]}
              onPress={() => setOrderMode("tacos")}
              activeOpacity={0.8}
            >
              <Text style={[styles.segmentText, orderMode === "tacos" && styles.segmentTextActive]}>
                🌮 Por Tacos / Orden
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Selector de Gramaje o Piezas */}
        {orderMode === "weight" ? (
          <View style={styles.weightSection}>
            <View style={styles.weightHeaderRow}>
              <Text style={styles.sectionHeading}>Selecciona el gramaje</Text>
              <Text style={styles.basePriceBadge}>${product.price} / kilo base</Text>
            </View>

            <View style={styles.presetsGrid}>
              {PRESET_WEIGHTS.map((p) => {
                const isSelected = selectedGrams === p.grams;
                return (
                  <TouchableOpacity
                    key={p.grams}
                    style={[styles.presetCard, isSelected && styles.presetCardSelected]}
                    onPress={() => setSelectedGrams(p.grams)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.presetLabel, isSelected && styles.presetLabelSelected]}>
                      {p.label}
                    </Text>
                    <Text style={[styles.presetSub, isSelected && styles.presetSubSelected]}>
                      {p.grams} g
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Ajuste fino +/- 50g */}
            <View style={styles.fineAdjustCard}>
              <View style={styles.fineAdjustHeader}>
                <Text style={styles.fineAdjustTitle}>AJUSTE FINO (±50G)</Text>
                <View style={styles.yieldBadge}>
                  <Text style={styles.yieldBadgeText}>
                    Rinde aprox. {Math.round(selectedGrams / 60)}-{Math.round(selectedGrams / 45)} tacos
                  </Text>
                </View>
              </View>

              <View style={styles.stepperRow}>
                <TouchableOpacity
                  style={styles.stepperBtn}
                  onPress={() => setSelectedGrams(Math.max(100, selectedGrams - 50))}
                  activeOpacity={0.7}
                >
                  <Text style={styles.stepperBtnText}>−</Text>
                </TouchableOpacity>

                <View style={styles.stepperDisplay}>
                  <Text style={styles.stepperValue}>
                    {selectedGrams} <Text style={{ fontSize: 16 }}>g</Text>
                  </Text>
                  <Text style={styles.stepperSubtext}>
                    Calculando precio exacto: {formatMoney(calculatedPrice)} para {selectedGrams}g
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.stepperBtn, styles.stepperBtnPlus]}
                  onPress={() => setSelectedGrams(selectedGrams + 50)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.stepperBtnText, { color: "#FFF" }]}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.weightSection}>
            <View style={styles.weightHeaderRow}>
              <Text style={styles.sectionHeading}>
                {isTaco ? "Número de tacos" : "Cantidad de piezas"}
              </Text>
              <Text style={styles.basePriceBadge}>${product.price} c/u</Text>
            </View>
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => setTacoPieces(Math.max(1, tacoPieces - 1))}
              >
                <Text style={styles.stepperBtnText}>−</Text>
              </TouchableOpacity>
              <View style={styles.stepperDisplay}>
                <Text style={styles.stepperValue}>
                  {tacoPieces} {isTaco ? (tacoPieces === 1 ? "taco" : "tacos") : (tacoPieces === 1 ? "pieza" : "piezas")}
                </Text>
                <Text style={styles.stepperSubtext}>{formatMoney(calculatedPrice)} total (${product.price} c/u)</Text>
              </View>
              <TouchableOpacity
                style={[styles.stepperBtn, styles.stepperBtnPlus]}
                onPress={() => setTacoPieces(tacoPieces + 1)}
              >
                <Text style={[styles.stepperBtnText, { color: "#FFF" }]}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Término y Proporción */}
        <View style={styles.customSection}>
          <View style={styles.customHeader}>
            <Text style={styles.sectionHeading}>Término y Proporción</Text>
            <Text style={styles.customHint}>Elige tu gusto</Text>
          </View>

          <View style={styles.radioGrid}>
            <TouchableOpacity
              style={[styles.radioCard, cuerito === "con_cuerito" && styles.radioCardSelected]}
              onPress={() => setCuerito("con_cuerito")}
              activeOpacity={0.8}
            >
              <View style={[styles.radioCircle, cuerito === "con_cuerito" && styles.radioCircleActive]}>
                {cuerito === "con_cuerito" && <View style={styles.radioDot} />}
              </View>
              <View>
                <Text style={styles.radioTitle}>Con cuerito</Text>
                <Text style={styles.radioSub}>Surtido clásico</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.radioCard, cuerito === "sin_cuerito" && styles.radioCardSelected]}
              onPress={() => setCuerito("sin_cuerito")}
              activeOpacity={0.8}
            >
              <View style={[styles.radioCircle, cuerito === "sin_cuerito" && styles.radioCircleActive]}>
                {cuerito === "sin_cuerito" && <View style={styles.radioDot} />}
              </View>
              <View>
                <Text style={styles.radioTitle}>Sin cuerito</Text>
                <Text style={styles.radioSub}>Pura carne magra</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.radioCard, coccion === "jugosa" && styles.radioCardSelected]}
              onPress={() => setCoccion("jugosa")}
              activeOpacity={0.8}
            >
              <View style={[styles.radioCircle, coccion === "jugosa" && styles.radioCircleActive]}>
                {coccion === "jugosa" && <View style={styles.radioDot} />}
              </View>
              <View>
                <Text style={styles.radioTitle}>Jugosa</Text>
                <Text style={styles.radioSub}>Suave y tierna</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.radioCard, coccion === "bien_doradita" && styles.radioCardSelected]}
              onPress={() => setCoccion("bien_doradita")}
              activeOpacity={0.8}
            >
              <View style={[styles.radioCircle, coccion === "bien_doradita" && styles.radioCircleActive]}>
                {coccion === "bien_doradita" && <View style={styles.radioDot} />}
              </View>
              <View>
                <Text style={styles.radioTitle}>Bien doradita</Text>
                <Text style={styles.radioSub}>Toque crujiente</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Complementos Incluidos [GRATIS] */}
        <View style={styles.customSection}>
          <View style={styles.customHeader}>
            <Text style={styles.sectionHeading}>Complementos incluidos</Text>
            <View style={styles.freeBadge}>
              <Text style={styles.freeBadgeText}>GRATIS</Text>
            </View>
          </View>

          <View style={styles.complementsList}>
            {availableComplements.map((item) => {
              const isChecked = selectedComplements.includes(item.id);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.complementItem}
                  onPress={() => toggleComplement(item.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.complementLeft}>
                    <Text style={{ fontSize: 18 }}>{item.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.complementTitle}>{item.title}</Text>
                      <Text style={styles.complementDesc}>{item.desc}</Text>
                    </View>
                  </View>
                  <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
                    {isChecked && <Icons.Check size={12} color="#FFF" />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Notas para el taquero */}
        <View style={styles.notesSection}>
          <Text style={styles.sectionHeading}>Notas para el taquero / cocina</Text>
          <TextInput
            style={styles.notesInput}
            placeholder="Ej. Por favor bien calientito, maciza doradita y salsa roja extra..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={3}
            value={notes}
            onChangeText={setNotes}
          />
          <Text style={styles.notesFooter}>
            Haremos todo lo posible para preparar tu pedido exactamente como te gusta.
          </Text>
        </View>

        {isOutOfStock && (
          <View style={styles.outOfStockAlert}>
            <Icons.Alert size={18} color={Colors.primary} />
            <Text style={styles.outOfStockAlertText}>
              Este producto no se puede ordenar actualmente porque se han agotado las carnitas en el cazo.
            </Text>
          </View>
        )}

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Sticky Bottom Bar */}
      <View style={styles.stickyFooter}>
        <View style={styles.subtotalColumn}>
          <Text style={styles.subtotalLabel}>SUBTOTAL ESTIMADO</Text>
          <Text style={[styles.subtotalValue, isOutOfStock && { color: Colors.textMuted }]}>
            {formatMoney(calculatedPrice)}
          </Text>
          <Text style={styles.subtotalUnits}>
            {isOutOfStock
              ? "Agotado en cazo"
              : isWeight
              ? `${selectedGrams}g seleccionados`
              : `${tacoPieces} piezas`}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.submitButton,
            isOutOfStock && { backgroundColor: Colors.border, shadowOpacity: 0 },
          ]}
          onPress={handleAddToCart}
          disabled={isOutOfStock}
          activeOpacity={0.85}
        >
          {isOutOfStock ? (
            <Text style={[styles.submitButtonText, { color: Colors.textMuted }]}>
              Agotado (Sin Carnitas)
            </Text>
          ) : (
            <>
              <Icons.Bag size={18} color="#FFF" />
              <Text style={styles.submitButtonText}>
                Agregar {isWeight ? `${selectedGrams}g` : `${tacoPieces} pz`} • {formatMoney(calculatedPrice)}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.card,
    maxWidth: 440,
    width: "100%",
    alignSelf: "center",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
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
    fontWeight: "800",
    color: Colors.text,
  },
  avatarMini: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.goldLight,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  heroVisual: {
    height: 200,
    backgroundColor: "#FCE7D2",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  heroImage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  heroTagsRow: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    zIndex: 2,
  },
  heroTagFresh: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  heroTagFreshText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "800",
  },
  heroTagRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  heroTagRatingText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.text,
  },
  heroEmojiLarge: {
    fontSize: 72,
  },
  heroActiveTag: {
    position: "absolute",
    bottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(15,23,42,0.75)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    zIndex: 2,
  },
  heroActiveTagText: {
    color: "#FFF",
    fontSize: 11,
    fontWeight: "700",
  },
  infoSection: {
    backgroundColor: Colors.card,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  productTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: Colors.text,
    marginBottom: 4,
  },
  productSubtitle: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.blue,
    marginBottom: 8,
  },
  productDescription: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  segmentedContainer: {
    flexDirection: "row",
    margin: 16,
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 10,
  },
  segmentBtnActive: {
    backgroundColor: Colors.card,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textMuted,
  },
  segmentTextActive: {
    color: Colors.text,
  },
  weightSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  weightHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.text,
  },
  basePriceBadge: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.blue,
    backgroundColor: Colors.blueLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  presetsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  presetCard: {
    width: "31%",
    backgroundColor: Colors.card,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  presetCardSelected: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blue,
  },
  presetLabel: {
    fontSize: 15,
    fontWeight: "900",
    color: Colors.text,
  },
  presetLabelSelected: {
    color: "#FFF",
  },
  presetSub: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  presetSubSelected: {
    color: "rgba(255,255,255,0.85)",
  },
  fineAdjustCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  fineAdjustHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  fineAdjustTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  yieldBadge: {
    backgroundColor: Colors.blueLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  yieldBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: Colors.blue,
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperBtnPlus: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blue,
  },
  stepperBtnText: {
    fontSize: 22,
    fontWeight: "900",
    color: Colors.text,
  },
  stepperDisplay: {
    alignItems: "center",
  },
  stepperValue: {
    fontSize: 24,
    fontWeight: "900",
    color: Colors.text,
  },
  stepperSubtext: {
    fontSize: 11,
    color: Colors.blue,
    fontWeight: "600",
    marginTop: 2,
  },
  customSection: {
    backgroundColor: Colors.card,
    padding: 16,
    marginBottom: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  customHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  customHint: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: "600",
  },
  radioGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  radioCard: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  radioCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioCircleActive: {
    borderColor: Colors.primary,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  radioTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.text,
  },
  radioSub: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  freeBadge: {
    backgroundColor: Colors.goldLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  freeBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    color: Colors.gold,
  },
  complementsList: {
    gap: 8,
  },
  complementItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  complementLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  complementTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.text,
  },
  complementDesc: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  notesSection: {
    padding: 16,
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  notesInput: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    fontSize: 12,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 8,
    textAlignVertical: "top",
    minHeight: 65,
  },
  notesFooter: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 6,
    fontStyle: "italic",
  },
  stickyFooter: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 8,
  },
  subtotalColumn: {
    flex: 1,
  },
  subtotalLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
  subtotalValue: {
    fontSize: 18,
    fontWeight: "900",
    color: Colors.text,
  },
  subtotalUnits: {
    fontSize: 10,
    color: Colors.blue,
    fontWeight: "700",
  },
  submitButton: {
    flex: 1.8,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 8,
  },
  submitButtonText: {
    color: "#FFF",
    fontWeight: "900",
    fontSize: 13,
  },
  outOfStockAlert: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(200, 29, 37, 0.08)",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(200, 29, 37, 0.25)",
    marginHorizontal: 16,
    marginTop: 10,
  },
  outOfStockAlertText: {
    flex: 1,
    fontSize: 12,
    color: Colors.primary,
    fontWeight: "700",
  },
});
