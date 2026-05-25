import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";

type BadgeVariant = "success" | "warning" | "destructive" | "primary" | "muted";

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

export function Badge({ label, variant = "primary" }: BadgeProps) {
  const colors = useColors();

  const variantStyles: Record<BadgeVariant, { bg: string; text: string }> = {
    success: { bg: colors.success + "1A", text: colors.success },
    warning: { bg: colors.warning + "1A", text: colors.warning },
    destructive: { bg: colors.destructive + "1A", text: colors.destructive },
    primary: { bg: colors.primary + "1A", text: colors.primary },
    muted: { bg: colors.muted, text: colors.mutedForeground },
  };

  const vs = variantStyles[variant];

  return (
    <View style={[styles.badge, { backgroundColor: vs.bg }]}>
      <Text style={[styles.label, { color: vs.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
});
