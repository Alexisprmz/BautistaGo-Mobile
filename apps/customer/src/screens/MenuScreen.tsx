import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from "react-native";
import { Colors, formatMoney } from "@bautistago/ui";
import { Icons } from "../components/Icons";
import { Header } from "../components/Header";
import { useCart } from "../store/cart";
import { api } from "../services/api";
import type { Product } from "@bautistago/api-client";
import type { ScreenName } from "../types";

interface MenuScreenProps {
  onSelectProduct: (product: Product) => void;
  onNavigate: (screen: ScreenName) => void;
  onNotificationsPress?: () => void;
}

const CATEGORIES = [
  { id: "all", label: "Todos", icon: "📖" },
  { id: "tacos", label: "Tacos", icon: "🌮" },
  { id: "kilo", label: "Carnitas por Kilo", icon: "⚖️" },
  { id: "antojitos", label: "Tortas y Gorditas", icon: "🥪" },
  { id: "chicharron", label: "Chicharrón", icon: "🥓" },
];

export function MenuScreen({ onSelectProduct, onNavigate, onNotificationsPress }: MenuScreenProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const { totalCount, total } = useCart();

  useEffect(() => {
    let alive = true;
    api.products
      .list(false)
      .then((data) => {
        if (alive) {
          setProducts(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.warn("Error al cargar productos", err);
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const filteredProducts = products.filter((p) => {
    const nameLower = p.name.toLowerCase();
    const descLower = p.description.toLowerCase();
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch =
      query === "" ||
      nameLower.includes(query) ||
      descLower.includes(query);

    if (!matchesSearch) return false;

    if (selectedCategory === "all") return true;

    if (selectedCategory === "tacos") {
      // Solo tacos: Taco de Carnitas, etc.
      return nameLower.includes("taco");
    }

    if (selectedCategory === "kilo") {
      // Exclusivo Carnitas por Kilo o Gramo (sin chicharrón ni tacos ni tortas/gorditas)
      const isWeight =
        p.pricingType === "BY_WEIGHT_KG" ||
        p.pricingType === "BY_WEIGHT_G" ||
        nameLower.includes("kg") ||
        nameLower.includes("kilo") ||
        nameLower.includes("gramo");
      const isChicharron = nameLower.includes("chicharrón") || nameLower.includes("chicharron");
      const isTaco = nameLower.includes("taco");
      const isAntojito = nameLower.includes("torta") || nameLower.includes("gordita");
      return isWeight && !isChicharron && !isTaco && !isAntojito;
    }

    if (selectedCategory === "antojitos") {
      // Tortas y gorditas
      return nameLower.includes("torta") || nameLower.includes("gordita");
    }

    if (selectedCategory === "chicharron") {
      // Todo lo relacionado a chicharrón
      return nameLower.includes("chicharrón") || nameLower.includes("chicharron");
    }

    return true;
  });

  return (
    <View style={styles.container}>
      <Header
        onAddressPress={() => onNavigate("checkout")}
        onNotificationsPress={onNotificationsPress}
        onProfilePress={() => onNavigate("profile")}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Barra de Búsqueda */}
        <View style={styles.searchRow}>
          <View style={styles.searchBar}>
            <Icons.Search size={16} />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar maciza, surtida, gorditas, salsas..."
              placeholderTextColor={Colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>

        {/* Categorías Horizontales */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesScroll}>
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryPill, isSelected && styles.categoryPillSelected]}
                onPress={() => setSelectedCategory(cat.id)}
                activeOpacity={0.7}
              >
                <Text style={styles.categoryIcon}>{cat.icon}</Text>
                <Text style={[styles.categoryLabel, isSelected && styles.categoryLabelSelected]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Sección: Selección del Cazo */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionAccent} />
          <View>
            <Text style={styles.sectionTitle}>Selección del Cazo</Text>
            <Text style={styles.sectionSubtitle}>Precios netos con guarnición y tortillas</Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Conectando con el cazo...</Text>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No se encontraron productos disponibles</Text>
          </View>
        ) : (
          <View style={styles.productsList}>
            {filteredProducts.map((product) => {
              const isWeight = product.pricingType === "BY_WEIGHT_KG" || product.pricingType === "BY_WEIGHT_G";
              let priceDisplay = `$${product.price}`;
              if (product.pricingType === "BY_WEIGHT_KG") {
                priceDisplay = `$${product.price} / kg`;
              } else if (product.pricingType === "BY_WEIGHT_G") {
                priceDisplay = `$${(Number(product.price) * 1000).toFixed(0)} / kg ($${product.price}/g)`;
              } else if (product.name.toLowerCase().includes("taco")) {
                priceDisplay = `$${product.price} / taco`;
              } else if (product.name.toLowerCase().includes("torta")) {
                priceDisplay = `$${product.price} / torta`;
              } else if (product.name.toLowerCase().includes("gordita")) {
                priceDisplay = `$${product.price} / gordita`;
              } else {
                priceDisplay = `$${product.price} / pza`;
              }

              return (
                <View key={product.id} style={styles.productCard}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.badgeRow}>
                      <View style={styles.badgePopular}>
                        <Icons.Star size={10} color={Colors.gold} />
                        <Text style={styles.badgePopularText}>Más pedido</Text>
                      </View>
                      <View style={styles.badgeFresh}>
                        <Text style={styles.badgeFreshText}>● RECIÉN DORADO</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.cardBody}>
                    <View style={styles.cardInfo}>
                      <Text style={styles.productName}>{product.name}</Text>
                      <Text style={styles.productDescription} numberOfLines={2}>
                        {product.description}
                      </Text>

                      <Text style={styles.productPrice}>{priceDisplay}</Text>
                      <Text style={styles.productInclude}>✓ Incluye tortillas hechas a mano y salsas</Text>
                    </View>

                    <View style={styles.cardVisual}>
                      <View style={styles.productImagePlaceholder}>
                        <Text style={styles.productImageEmoji}>
                          {product.name.toLowerCase().includes("taco")
                            ? "🌮"
                            : product.name.toLowerCase().includes("chicharrón")
                            ? "🥓"
                            : "🍲"}
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={[styles.actionButton, isWeight ? styles.actionButtonBlue : styles.actionButtonRed]}
                        onPress={() => onSelectProduct(product)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.actionButtonText}>
                          {isWeight ? "+ Elegir peso" : "+ Agregar"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Floating Bottom Cart Bar */}
      {totalCount > 0 && (
        <View style={styles.floatingCartContainer}>
          <TouchableOpacity
            style={styles.floatingCartButton}
            onPress={() => onNavigate("checkout")}
            activeOpacity={0.9}
          >
            <View style={styles.floatingCartLeft}>
              <View style={styles.cartCountBadge}>
                <Text style={styles.cartCountText}>{totalCount}</Text>
              </View>
              <View>
                <Text style={styles.floatingCartTitle}>MI CANASTA BAUTISTA</Text>
                <Text style={styles.floatingCartPrice}>{formatMoney(total)}</Text>
              </View>
            </View>

            <View style={styles.floatingCartRight}>
              <Text style={styles.floatingCartActionText}>Ver pedido</Text>
              <Icons.ArrowRight size={16} color="#FFF" />
            </View>
          </TouchableOpacity>
        </View>
      )}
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
    paddingBottom: 24,
  },
  bannerCard: {
    margin: 16,
    backgroundColor: Colors.primary,
    borderRadius: 20,
    padding: 16,
    flexDirection: "row",
    overflow: "hidden",
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  bannerContent: {
    flex: 1,
  },
  bannerTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  bannerTagText: {
    color: "#FFF",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  bannerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 22,
    marginBottom: 4,
  },
  bannerSubtitle: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 11,
    lineHeight: 15,
    marginBottom: 12,
  },
  bannerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFF",
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bannerButtonText: {
    color: Colors.primary,
    fontWeight: "900",
    fontSize: 12,
  },
  bannerArt: {
    width: 65,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerEmoji: {
    fontSize: 48,
  },
  searchRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 12,
  },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
  },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  categoriesScroll: {
    paddingLeft: 16,
    marginBottom: 16,
  },
  categoryPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginRight: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 6,
  },
  categoryPillSelected: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blue,
  },
  categoryIcon: {
    fontSize: 14,
  },
  categoryLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textSecondary,
  },
  categoryLabelSelected: {
    color: "#FFF",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 10,
  },
  sectionAccent: {
    width: 5,
    height: 28,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: Colors.text,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  loadingContainer: {
    padding: 30,
    alignItems: "center",
  },
  loadingText: {
    marginTop: 8,
    color: Colors.textMuted,
    fontSize: 12,
  },
  emptyContainer: {
    padding: 30,
    alignItems: "center",
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  productsList: {
    paddingHorizontal: 16,
    gap: 14,
  },
  productCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 6,
  },
  badgePopular: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.goldLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgePopularText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.gold,
  },
  badgeFresh: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeFreshText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.emerald,
  },
  cardBody: {
    flexDirection: "row",
    gap: 12,
  },
  cardInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.text,
    marginBottom: 4,
  },
  productDescription: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: 8,
  },
  productPrice: {
    fontSize: 17,
    fontWeight: "900",
    color: Colors.blue,
  },
  productInclude: {
    fontSize: 11,
    color: Colors.emerald,
    marginTop: 3,
    fontWeight: "600",
  },
  cardVisual: {
    width: 100,
    alignItems: "center",
    justifyContent: "space-between",
  },
  productImagePlaceholder: {
    width: 80,
    height: 70,
    borderRadius: 12,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  productImageEmoji: {
    fontSize: 36,
  },
  actionButton: {
    width: "100%",
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 6,
  },
  actionButtonBlue: {
    backgroundColor: Colors.blue,
  },
  actionButtonRed: {
    backgroundColor: Colors.primary,
  },
  actionButtonText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 11,
  },
  floatingCartContainer: {
    position: "absolute",
    bottom: 12,
    left: 16,
    right: 16,
  },
  floatingCartButton: {
    backgroundColor: Colors.primaryDark,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  floatingCartLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cartCountBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  cartCountText: {
    color: "#FFF",
    fontWeight: "900",
    fontSize: 14,
  },
  floatingCartTitle: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  floatingCartPrice: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "900",
  },
  floatingCartRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  floatingCartActionText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 12,
  },
});
