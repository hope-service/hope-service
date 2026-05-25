import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Redirect, Tabs } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { Platform, StyleSheet, View, useColorScheme } from "react-native";

import { useAuth, canSeeFinanceTab, canSeeClientsTab } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

function NativeTabLayout() {
  const { user } = useAuth();
  const showFinance = canSeeFinanceTab(user?.role);
  const showClients = canSeeClientsTab(user?.role);
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "house", selected: "house.fill" }} />
        <Label>Tableau</Label>
      </NativeTabs.Trigger>
      {showFinance && (
        <NativeTabs.Trigger name="finance">
          <Icon sf={{ default: "banknote", selected: "banknote.fill" }} />
          <Label>Finance</Label>
        </NativeTabs.Trigger>
      )}
      <NativeTabs.Trigger name="materiels">
        <Icon sf={{ default: "wrench.and.screwdriver", selected: "wrench.and.screwdriver.fill" }} />
        <Label>Matériels</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="rh">
        <Icon sf={{ default: "person.3", selected: "person.3.fill" }} />
        <Label>Personnel</Label>
      </NativeTabs.Trigger>
      {showClients && (
        <NativeTabs.Trigger name="clients">
          <Icon sf={{ default: "briefcase", selected: "briefcase.fill" }} />
          <Label>Clients</Label>
        </NativeTabs.Trigger>
      )}
      <NativeTabs.Trigger name="planning">
        <Icon sf={{ default: "calendar", selected: "calendar.fill" }} />
        <Label>Planning</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();
  const showFinance = canSeeFinanceTab(user?.role);
  const showClients = canSeeClientsTab(user?.role);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: isIOS ? "transparent" : colors.background,
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: colors.border,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : isWeb ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />
          ) : null,
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: "Inter_500Medium",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Tableau",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="house.fill" tintColor={color} size={22} />
            ) : (
              <Feather name="grid" size={20} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="finance"
        options={{
          href: showFinance ? undefined : null,
          title: "Finance",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="banknote.fill" tintColor={color} size={22} />
            ) : (
              <Feather name="dollar-sign" size={20} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="materiels"
        options={{
          title: "Matériels",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="wrench.and.screwdriver.fill" tintColor={color} size={22} />
            ) : (
              <Feather name="tool" size={20} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="rh"
        options={{
          title: "Personnel",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="person.3.fill" tintColor={color} size={22} />
            ) : (
              <Feather name="users" size={20} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="clients"
        options={{
          href: showClients ? undefined : null,
          title: "Clients",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="briefcase.fill" tintColor={color} size={22} />
            ) : (
              <Feather name="briefcase" size={20} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="planning"
        options={{
          title: "Planning",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="calendar.fill" tintColor={color} size={22} />
            ) : (
              <Feather name="calendar" size={20} color={color} />
            ),
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  const { user, isLoading } = useAuth();

  if (!isLoading && !user) {
    return <Redirect href="/login" />;
  }

  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
