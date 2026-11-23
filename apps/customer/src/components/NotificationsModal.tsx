import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from "react-native";
import { Colors } from "@bautistago/ui";
import { Icons } from "./Icons";
import { useNotifications } from "../store/notifications";
import type { ScreenName } from "../types";

interface NotificationsModalProps {
  visible: boolean;
  onClose: () => void;
  onNavigate: (screen: ScreenName) => void;
}

export function NotificationsModal({
  visible,
  onClose,
  onNavigate,
}: NotificationsModalProps) {
  const { notifications, markAllAsRead, clearAll } = useNotifications();

  const handleSelectNotif = () => {
    markAllAsRead();
    onClose();
    onNavigate("tracking");
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icons.Bell size={20} color={Colors.primary} />
            <Text style={styles.headerTitle}>Notificaciones del Pedido</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Icons.Close size={20} color={Colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {notifications.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Text style={{ fontSize: 36 }}>🔔</Text>
              </View>
              <Text style={styles.emptyTitle}>Sin notificaciones nuevas</Text>
              <Text style={styles.emptySubtitle}>
                Te avisaremos aquí y con alertas en tiempo real cada paso de tu pedido: desde que el cazo recibe tu comanda hasta que el repartidor llega a tu puerta.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              <View style={styles.actionsBar}>
                <Text style={styles.countText}>{notifications.length} actualizaciones</Text>
                <TouchableOpacity onPress={clearAll}>
                  <Text style={styles.clearText}>Limpiar historial</Text>
                </TouchableOpacity>
              </View>

              {notifications.map((item) => {
                const date = new Date(item.timestamp);
                const timeStr = date.toLocaleTimeString("es-MX", {
                  hour: "2-digit",
                  minute: "2-digit",
                });

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.itemCard, !item.read && styles.itemCardUnread]}
                    onPress={handleSelectNotif}
                    activeOpacity={0.8}
                  >
                    <View style={styles.itemEmojiCircle}>
                      <Text style={{ fontSize: 22 }}>{item.emoji}</Text>
                    </View>

                    <View style={styles.itemContent}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemTitle}>{item.title}</Text>
                        <Text style={styles.itemTime}>{timeStr}</Text>
                      </View>
                      <Text style={styles.itemMessage}>{item.message}</Text>
                      <Text style={styles.itemLink}>Ver rastreo en vivo →</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
    maxWidth: 440,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.text,
  },
  closeBtn: {
    padding: 6,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: Colors.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 300,
  },
  list: {
    gap: 10,
  },
  actionsBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  countText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.textSecondary,
  },
  clearText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primary,
  },
  itemCard: {
    flexDirection: "row",
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    gap: 12,
  },
  itemCardUnread: {
    borderColor: Colors.primary,
    backgroundColor: "#FFF9F8",
  },
  itemEmojiCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  itemContent: {
    flex: 1,
  },
  itemTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.text,
    flex: 1,
  },
  itemTime: {
    fontSize: 10,
    color: Colors.textMuted,
    marginLeft: 6,
  },
  itemMessage: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: 4,
  },
  itemLink: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.blue,
  },
});
