export const Colors = {
  primary: "#C81D25", // Rojo Carnitas Bautista
  primaryDark: "#991B1B",
  primaryLight: "#FEE2E2",
  blue: "#1D4ED8",
  blueLight: "#EFF6FF",
  gold: "#D97706",
  goldLight: "#FEF3C7",
  emerald: "#059669",
  emeraldLight: "#D1FAE5",
  background: "#F8FAFC",
  card: "#FFFFFF",
  text: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#94A3B8",
  border: "#E2E8F0",
  borderLight: "#F1F5F9",
};

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)} MXN`;
}

export function formatWeight(grams: number): string {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${Number(kg.toFixed(2))} kg (${grams.toLocaleString("es-MX")} g)`;
  }
  return `${grams} g`;
}
