import React, { useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated } from "react-native";
import { Colors } from "@bautistago/ui";
import { Icons } from "./Icons";
import { useNotifications } from "../store/notifications";
import type { ScreenName } from "../types";

interface NotificationToastProps {
  onNavigate: (screen: ScreenName) => void;
}

export function NotificationToast({ onNavigate }: NotificationToastProps) {
  const { activeToast, dismissToast } = useNotifications();

  useEffect(() => {
    if (activeToast) {
      const timer = setTimeout(() => {
        dismissToast();
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [activeToast, dismissToast]);

  if (!activeToast) return null;

  const handlePress = () => {
    dismissToast();
    onNavigate("tracking");
  };

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        style={styles.container}
        onPress={handlePress}
        activeOpacity={0.9}
      >
        <View style={styles.leftAccent} />

        <View style={styles.emojiCircle}>
          <Text style={styles.emojiText}>{activeToast.emoji}</Text>
        </View>

        <View style={styles.content}>
          <View style={styles.headerRow}>
            <Text style={styles.badgeLabel}>ACTUALIZACIÓN DE PEDIDO</Text>
            <Text style={styles.timeLabel}>Ahora</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {activeToast.title}
          </Text>
          <Text style={styles.message} numberOfLines={2}>
            {activeToast.message}
          </Text>
          <Text style={styles.ctaText}>Toca para ver el rastreo en vivo →</Text>
        </View>

        <TouchableOpacity
          style={styles.closeBtn}
          onPress={(e) => {
            e.stopPropagation();
            dismissToast();
          }}
          hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
        >
          <Icons.Close size={14} color={Colors.textMuted} />
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    top: 14,
    left: 12,
    right: 12,
    zIndex: 99999,
  },
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 12,
    paddingLeft: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
    overflow: "hidden",
  },
  leftAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
    backgroundColor: Colors.primary,
  },
  emojiCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  emojiText: {
    fontSize: 22,
  },
  content: {
    flex: 1,
    paddingRight: 6,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  badgeLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  timeLabel: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  title: {
    fontSize: 14,
    fontWeight: "800",
    color: Colors.text,
    marginBottom: 2,
  },
  message: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: 4,
  },
  ctaText: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.blue,
  },
  closeBtn: {
    padding: 6,
    alignSelf: "flex-start",
  },
});
