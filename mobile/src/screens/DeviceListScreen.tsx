import React, { useCallback } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAlerts } from "../alerts/AlertsContext";
import { api } from "../api/client";
import type { Device } from "../api/types";
import { useAuth, useAuthedRequest } from "../auth/AuthContext";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import { useAsyncData } from "../hooks/useAsyncData";
import { colors, spacing } from "../theme";

interface Props {
  onSelectDevice: (deviceId: string) => void;
}

export function DeviceListScreen({ onSelectDevice }: Props) {
  const { session } = useAuth();
  const authed = useAuthedRequest();
  const { alerts } = useAlerts();

  const token = session?.token ?? null;

  const fetchDevices = useCallback((): Promise<Device[]> => {
    if (!token) return Promise.resolve([]);
    return authed(() => api.listDevices(token));
  }, [authed, token]);

  const {
    data: devices,
    error,
    loading,
    refreshing,
    refresh,
    retry,
  } = useAsyncData(fetchDevices);

  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (loading || !devices) return <LoadingState label="Loading devices…" />;

  return (
    <FlatList
      data={devices}
      keyExtractor={(device) => device.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={colors.accent}
        />
      }
      ListEmptyComponent={
        <EmptyState message="No devices are registered yet. Create one with POST /api/device." />
      }
      renderItem={({ item }) => {
        const deviceAlerts = alerts.filter(
          (alert) => alert.deviceId === item.id,
        );
        const critical = deviceAlerts.some(
          (alert) => alert.severity === "critical",
        );

        return (
          <Pressable
            style={styles.card}
            onPress={() => onSelectDevice(item.id)}
            testID={`device-${item.id}`}
          >
            <View style={styles.cardText}>
              <Text style={styles.deviceId}>{item.id}</Text>
              <Text style={styles.meta}>
                {item.id === session?.deviceId ? "Your device · " : ""}
                {deviceAlerts.length === 0
                  ? "No active alerts"
                  : `${deviceAlerts.length} alert${deviceAlerts.length === 1 ? "" : "s"}`}
              </Text>
            </View>
            {deviceAlerts.length > 0 ? (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: critical
                      ? colors.critical
                      : colors.warning,
                  },
                ]}
              >
                <Text style={styles.badgeLabel}>{deviceAlerts.length}</Text>
              </View>
            ) : null}
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 10,
    minWidth: 24,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeLabel: {
    color: colors.background,
    fontWeight: "800",
    textAlign: "center",
  },
  card: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  cardText: {
    flex: 1,
  },
  chevron: {
    color: colors.textMuted,
    fontSize: 22,
  },
  deviceId: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },
  list: {
    padding: spacing.md,
  },
  meta: {
    color: colors.textMuted,
    marginTop: 2,
  },
});
