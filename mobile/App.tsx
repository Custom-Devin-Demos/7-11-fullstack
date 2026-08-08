import React, { useState } from "react";
import {
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AlertsProvider, useAlerts } from "./src/alerts/AlertsContext";
import { AuthProvider, useAuth } from "./src/auth/AuthContext";
import { LoadingState } from "./src/components/states";
import { AlertsScreen } from "./src/screens/AlertsScreen";
import { DeviceDetailScreen } from "./src/screens/DeviceDetailScreen";
import { DeviceListScreen } from "./src/screens/DeviceListScreen";
import { SignInScreen } from "./src/screens/SignInScreen";
import { colors, spacing } from "./src/theme";

type Tab = "devices" | "alerts";

function SignedInApp() {
  const { signOut } = useAuth();
  const { alerts } = useAlerts();
  const [tab, setTab] = useState<Tab>("devices");
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);

  return (
    <View style={styles.flex}>
      <View style={styles.topBar}>
        <Text style={styles.brand}>Sensor Monitor</Text>
        <Pressable onPress={() => void signOut()} testID="signout-button">
          <Text style={styles.signOut}>Sign out</Text>
        </Pressable>
      </View>

      <View style={styles.flex}>
        {tab === "devices" ? (
          selectedDevice === null ? (
            <DeviceListScreen onSelectDevice={setSelectedDevice} />
          ) : (
            <DeviceDetailScreen
              deviceId={selectedDevice}
              onBack={() => setSelectedDevice(null)}
            />
          )
        ) : (
          <AlertsScreen />
        )}
      </View>

      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tab, tab === "devices" && styles.tabActive]}
          onPress={() => setTab("devices")}
          testID="tab-devices"
        >
          <Text
            style={[
              styles.tabLabel,
              tab === "devices" && styles.tabLabelActive,
            ]}
          >
            Devices
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, tab === "alerts" && styles.tabActive]}
          onPress={() => setTab("alerts")}
          testID="tab-alerts"
        >
          <Text
            style={[styles.tabLabel, tab === "alerts" && styles.tabLabelActive]}
          >
            Alerts{alerts.length > 0 ? ` (${alerts.length})` : ""}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Root() {
  const { session, restoring } = useAuth();

  if (restoring) return <LoadingState label="Restoring session…" />;
  if (!session) return <SignInScreen />;

  return (
    <AlertsProvider>
      <SignedInApp />
    </AlertsProvider>
  );
}

export default function App() {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />
      <AuthProvider>
        <Root />
      </AuthProvider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  brand: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
  },
  flex: {
    flex: 1,
  },
  root: {
    backgroundColor: colors.background,
    flex: 1,
  },
  signOut: {
    color: colors.accent,
    fontWeight: "700",
  },
  tab: {
    alignItems: "center",
    borderTopColor: "transparent",
    borderTopWidth: 2,
    flex: 1,
    paddingVertical: spacing.md,
  },
  tabActive: {
    borderTopColor: colors.accent,
  },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
  },
  tabLabel: {
    color: colors.textMuted,
    fontWeight: "700",
  },
  tabLabelActive: {
    color: colors.text,
  },
  topBar: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
});
