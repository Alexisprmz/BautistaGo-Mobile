import React from "react";
import { Text, Platform, type TextStyle } from "react-native";

// Inyectar fuente de Google Material Symbols en Web
if (Platform.OS === "web" && typeof document !== "undefined") {
  if (!document.getElementById("google-material-symbols")) {
    const link = document.createElement("link");
    link.id = "google-material-symbols";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200";
    document.head.appendChild(link);
  }
}

interface BaseIconProps {
  size?: number;
  color?: string;
  fill?: boolean;
  style?: TextStyle;
}

export function GoogleIcon({
  name,
  size = 20,
  color = "#0F172A",
  fill = false,
  style,
}: BaseIconProps & { name: string }) {
  return (
    <Text
      style={[
        {
          fontFamily: "Material Symbols Outlined",
          fontSize: size,
          lineHeight: size,
          color,
          textAlign: "center",
          userSelect: "none",
          ...(Platform.OS === "web"
            ? ({
                fontVariationSettings: fill ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400",
                display: "inline-block",
                verticalAlign: "middle",
              } as any)
            : {}),
        },
        style,
      ]}
    >
      {name}
    </Text>
  );
}

export const Icons = {
  Back: ({ size = 20, color = "#0F172A" }: BaseIconProps) => (
    <GoogleIcon name="arrow_back" size={size} color={color} />
  ),
  Search: ({ size = 18, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="search" size={size} color={color} />
  ),
  Filter: ({ size = 18, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="tune" size={size} color={color} />
  ),
  Pin: ({ size = 18, color = "#C81D25" }: BaseIconProps) => (
    <GoogleIcon name="location_on" size={size} color={color} fill />
  ),
  Bell: ({ size = 20, color = "#0F172A" }: BaseIconProps) => (
    <GoogleIcon name="notifications" size={size} color={color} />
  ),
  Motorcycle: ({ size = 20, color = "#C81D25" }: BaseIconProps) => (
    <GoogleIcon name="two_wheeler" size={size} color={color} />
  ),
  Utensils: ({ size = 20, color = "#C81D25" }: BaseIconProps) => (
    <GoogleIcon name="restaurant" size={size} color={color} />
  ),
  Receipt: ({ size = 20, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="receipt_long" size={size} color={color} />
  ),
  User: ({ size = 20, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="person" size={size} color={color} />
  ),
  AccountCircle: ({ size = 24, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="account_circle" size={size} color={color} />
  ),
  Check: ({ size = 16, color = "#FFFFFF" }: BaseIconProps) => (
    <GoogleIcon name="check" size={size} color={color} />
  ),
  CheckCircle: ({ size = 18, color = "#059669" }: BaseIconProps) => (
    <GoogleIcon name="check_circle" size={size} color={color} fill />
  ),
  Alert: ({ size = 18, color = "#C81D25" }: BaseIconProps) => (
    <GoogleIcon name="warning" size={size} color={color} fill />
  ),
  Trash: ({ size = 18, color = "#94A3B8" }: BaseIconProps) => (
    <GoogleIcon name="delete" size={size} color={color} />
  ),
  Lock: ({ size = 16, color = "#FFFFFF" }: BaseIconProps) => (
    <GoogleIcon name="lock" size={size} color={color} />
  ),
  Shield: ({ size = 16, color = "#2563EB" }: BaseIconProps) => (
    <GoogleIcon name="verified_user" size={size} color={color} />
  ),
  Bag: ({ size = 18, color = "#FFFFFF" }: BaseIconProps) => (
    <GoogleIcon name="shopping_bag" size={size} color={color} fill />
  ),
  Phone: ({ size = 16, color = "#1D4ED8" }: BaseIconProps) => (
    <GoogleIcon name="call" size={size} color={color} />
  ),
  Chat: ({ size = 16, color = "#FFFFFF" }: BaseIconProps) => (
    <GoogleIcon name="chat" size={size} color={color} />
  ),
  Fire: ({ size = 16, color = "#C81D25" }: BaseIconProps) => (
    <GoogleIcon name="local_fire_department" size={size} color={color} fill />
  ),
  Star: ({ size = 14, color = "#D97706" }: BaseIconProps) => (
    <GoogleIcon name="star" size={size} color={color} fill />
  ),
  ArrowRight: ({ size = 16, color = "#FFFFFF" }: BaseIconProps) => (
    <GoogleIcon name="arrow_forward" size={size} color={color} />
  ),
  Close: ({ size = 18, color = "#0F172A" }: BaseIconProps) => (
    <GoogleIcon name="close" size={size} color={color} />
  ),
  Cash: ({ size = 20, color = "#C81D25" }: BaseIconProps) => (
    <GoogleIcon name="payments" size={size} color={color} />
  ),
  Pot: ({ size = 18, color = "#D97706" }: BaseIconProps) => (
    <GoogleIcon name="soup_kitchen" size={size} color={color} />
  ),
  Mail: ({ size = 18, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="mail" size={size} color={color} />
  ),
  Eye: ({ size = 18, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="visibility" size={size} color={color} />
  ),
  EyeOff: ({ size = 18, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="visibility_off" size={size} color={color} />
  ),
  Logout: ({ size = 18, color = "#C81D25" }: BaseIconProps) => (
    <GoogleIcon name="logout" size={size} color={color} />
  ),
  Badge: ({ size = 18, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="badge" size={size} color={color} />
  ),
  Store: ({ size = 18, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="storefront" size={size} color={color} />
  ),
  Home: ({ size = 18, color = "#64748B" }: BaseIconProps) => (
    <GoogleIcon name="home" size={size} color={color} />
  ),
};
