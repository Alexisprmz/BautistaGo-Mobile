import React, { useState, useEffect } from "react";
import { SafeAreaView, StyleSheet, Modal, View, Platform } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Colors } from "@bautistago/ui";
import { MenuScreen } from "./src/screens/MenuScreen";
import { ProductDetailModal } from "./src/screens/ProductDetailModal";
import { CheckoutScreen } from "./src/screens/CheckoutScreen";
import { TrackingScreen } from "./src/screens/TrackingScreen";
import { HistoryScreen } from "./src/screens/HistoryScreen";
import { OrderDetailScreen } from "./src/screens/OrderDetailScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { BottomNav } from "./src/components/BottomNav";
import { NotificationToast } from "./src/components/NotificationToast";
import { NotificationsModal } from "./src/components/NotificationsModal";
import { api, authStorage } from "./src/services/api";
import { orderStore } from "./src/store/order";
import type { ScreenName } from "./src/types";
import type { Product, AuthUser, Order } from "@bautistago/api-client";

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(authStorage.getUser());
  const [currentScreen, setCurrentScreen] = useState<ScreenName>("menu");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedHistoryOrder, setSelectedHistoryOrder] = useState<Order | null>(null);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);

  useEffect(() => {
    orderStore.initGlobalSocket();
    if (authStorage.getTokens()) {
      // Refresca el perfil y renueva el accessToken silenciosamente si expiró tras recargar
      api.auth
        .me()
        .then((freshUser) => {
          const tokens = authStorage.getTokens();
          if (tokens && freshUser) {
            authStorage.setSession(freshUser, tokens);
          }
        })
        .catch(() => {
          // Si hay fallo de red temporal, conservamos la sesión almacenada; si es 401 expirado, onSessionExpired la limpia
        });
    }
    return authStorage.subscribeUser((newUser) => {
      setUser(newUser);
      if (newUser) {
        setCurrentScreen((prev) => (prev === "profile" ? "menu" : prev));
      }
    });
  }, []);

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
  };

  const handleCloseProductModal = () => {
    setSelectedProduct(null);
  };

  const handleAddedToCart = () => {
    setSelectedProduct(null);
  };

  // Si no está autenticado, la aplicación bloquea completamente el menú y el resto de pantallas
  if (!user) {
    return (
      <View style={Platform.OS === "web" ? styles.webWrapper : styles.nativeWrapper}>
        <SafeAreaView style={styles.phoneFrame}>
          <StatusBar style="dark" />
          <View style={styles.content}>
            <ProfileScreen onNavigate={(screen) => setCurrentScreen(screen)} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const showBottomNav =
    currentScreen === "menu" ||
    currentScreen === "tracking" ||
    currentScreen === "history" ||
    currentScreen === "order_detail" ||
    currentScreen === "profile";

  return (
    <View style={Platform.OS === "web" ? styles.webWrapper : styles.nativeWrapper}>
      <SafeAreaView style={styles.phoneFrame}>
        <StatusBar style="dark" />

        {/* Notificación Flotante en tiempo real (cada paso del pedido) */}
        <NotificationToast onNavigate={(screen) => setCurrentScreen(screen)} />

        <View style={styles.content}>
          {currentScreen === "menu" && (
            <MenuScreen
              onSelectProduct={handleSelectProduct}
              onNavigate={(screen) => setCurrentScreen(screen)}
              onNotificationsPress={() => setShowNotificationsModal(true)}
            />
          )}

          {currentScreen === "checkout" && (
            <CheckoutScreen
              onBack={() => setCurrentScreen("menu")}
              onOrderPlaced={() => setCurrentScreen("tracking")}
              onNavigate={(screen) => setCurrentScreen(screen)}
            />
          )}

          {currentScreen === "tracking" && (
            <TrackingScreen
              onNavigate={(screen) => setCurrentScreen(screen)}
              onNotificationsPress={() => setShowNotificationsModal(true)}
            />
          )}

          {currentScreen === "history" && (
            <HistoryScreen
              onNavigate={(screen) => setCurrentScreen(screen)}
              onSelectOrder={(order) => {
                setSelectedHistoryOrder(order);
                setCurrentScreen("order_detail");
              }}
              onNotificationsPress={() => setShowNotificationsModal(true)}
            />
          )}

          {currentScreen === "order_detail" && (
            <OrderDetailScreen
              order={selectedHistoryOrder}
              onBack={() => setCurrentScreen("history")}
              onNavigate={(screen) => setCurrentScreen(screen)}
              onNotificationsPress={() => setShowNotificationsModal(true)}
            />
          )}

          {currentScreen === "profile" && (
            <ProfileScreen
              onNavigate={(screen) => setCurrentScreen(screen)}
              onNotificationsPress={() => setShowNotificationsModal(true)}
            />
          )}
        </View>

        {/* Modal de Centro de Notificaciones */}
        <NotificationsModal
          visible={showNotificationsModal}
          onClose={() => setShowNotificationsModal(false)}
          onNavigate={(screen) => setCurrentScreen(screen)}
        />

        {/* Modal de Detalle de Producto */}
        {selectedProduct && (
          <Modal
            visible={true}
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={handleCloseProductModal}
          >
            <View style={Platform.OS === "web" ? styles.webModalWrapper : styles.nativeWrapper}>
              <ProductDetailModal
                product={selectedProduct}
                onClose={handleCloseProductModal}
                onAdded={handleAddedToCart}
              />
            </View>
          </Modal>
        )}

        {/* Barra de Navegación Inferior */}
        {showBottomNav && (
          <BottomNav
            currentScreen={currentScreen}
            onNavigate={(screen) => setCurrentScreen(screen)}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  webWrapper: {
    flex: 1,
    width: "100%",
    height: "100%",
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  webModalWrapper: {
    flex: 1,
    width: "100%",
    height: "100%",
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  nativeWrapper: {
    flex: 1,
  },
  phoneFrame: {
    flex: 1,
    width: "100%",
    maxWidth: 440,
    position: "relative",
    backgroundColor: Colors.card,
    ...(Platform.OS === "web"
      ? {
          height: "100%",
          maxHeight: "100%",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px #334155",
        }
      : {}),
  },
  content: {
    flex: 1,
    backgroundColor: Colors.background,
  },
});
