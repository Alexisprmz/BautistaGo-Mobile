import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Colors } from "@bautistago/ui";
import { Icons } from "./Icons";
import type { ScreenName } from "../types";
import { useActiveOrder } from "../store/order";

interface BottomNavProps {
  currentScreen: ScreenName;
  onNavigate: (screen: ScreenName) => void;
}

export function BottomNav({ currentScreen, onNavigate }: BottomNavProps) {
  const { activeOrder } = useActiveOrder();
  const hasActiveOrder = activeOrder && activeOrder.status !== "DELIVERED" && activeOrder.status !== "CANCELLED";

  const tabs: { screen: ScreenName; label: string; icon: React.ReactNode; showDot?: boolean }[] = [
    {
      screen: "menu",
      label: "Menú",
      icon: <Icons.Utensils color={currentScreen === "menu" ? Colors.primary : Colors.textMuted} />,
    },
    {
      screen: "tracking",
      label: "Rastreo",
      icon: <Icons.Motorcycle color={currentScreen === "tracking" ? Colors.blue : Colors.textMuted} />,
      showDot: !!hasActiveOrder,
    },
    {
      screen: "history",
      label: "Historial",
      icon: <Icons.Receipt color={currentScreen === "history" ? Colors.blue : Colors.textMuted} />,
    },
    {
      screen: "profile",
      label: "Perfil",
      icon: <Icons.User color={currentScreen === "profile" ? Colors.blue : Colors.textMuted} />,
    },
  ];

  return (
    <View style={styles.container}>
      {tabs.map((tab) => {
        const isActive = currentScreen === tab.screen;
        return (
          <TouchableOpacity
            key={tab.screen}
            style={styles.tabButton}
            onPress={() => onNavigate(tab.screen)}
            activeOpacity={0.7}
          >
            <View style={styles.iconContainer}>
              {tab.icon}
              {tab.showDot && <View style={styles.activeDot} />}
            </View>
            <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    height: 60,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    alignItems: "center",
    justifyContent: "space-around",
    paddingBottom: 4,
  },
  tabButton: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  iconContainer: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  activeDot: {
    position: "absolute",
    top: -2,
    right: -6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textMuted,
    marginTop: 2,
  },
  tabLabelActive: {
    color: Colors.text,
    fontWeight: "800",
  },
});
