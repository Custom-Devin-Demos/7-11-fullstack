import React from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useAlerts } from "../alerts/AlertsContext";
import type { ChannelStatus } from "../alerts/channel";
import { colors, spacing } from "../theme";
import { EmptyState } from "../components/states";

const STATUS_COLOR: Record<ChannelStatus, string> = {
  connecting: colors.warning,
  open: colors.success,
  offline: colors.critical,
};

const STATUS_LABEL: Record<ChannelStatus, string> = {
  connecting: "Connecting…",
  open: "Live",
  offline: "Disconnected",
};

export function AlertsScreen() {
  const { alerts, status, statusDetail, isFallback, reconnect, clear } =
    useAlerts();

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.statusRow}>
          <View
            style={[styles.dot, { backgroundColor: STATUS_COLOR[status] }]}
          />
          <Text style={styles.statusLabel} testID="alerts-status">
            {STATUS_LABEL[status]}
          </Text>
          <Text style={styles.source}>
            {isFallback ? "REST fallback" : "push channel"}
          </Text>
          <View style={styles.spacer} />
          {status === "offline" ? (
            <Pressable onPress={reconnect} testID="reconnect-button">
              <Text style={styles.action}>Reconnect</Text>
            </Pressable>
          ) : null}
          {alerts.length > 0 ? (
            <Pressable onPress={clear} testID="clear-alerts">
              <Text style={styles.action}>Clear</Text>
            </Pressable>
          ) : null}
        </View>
        {statusDetail ? (
          <Text style={styles.detail}>{statusDetail}</Text>
        ) : null}
      </View>

      <FlatList
        data={alerts}
        keyExtractor={(alert) => alert.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            message={
              status === "offline"
                ? "The alert channel is disconnected. Retrying automatically."
                : "No alerts have fired. Readings are within thresholds."
            }
          />
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.card,
              {
                borderLeftColor:
                  item.severity === "critical"
                    ? colors.critical
                    : colors.warning,
              },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.metric}>{item.metric}</Text>
              <Text
                style={[
                  styles.severity,
                  {
                    color:
                      item.severity === "critical"
                        ? colors.critical
                        : colors.warning,
                  },
                ]}
              >
                {item.severity}
              </Text>
            </View>
            <Text style={styles.message}>{item.message}</Text>
            <Text style={styles.meta}>
              {item.deviceId} · {new Date(item.receivedAt).toLocaleTimeString()}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    color: colors.accent,
    fontWeight: "700",
    marginLeft: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  detail: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  dot: {
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  header: {
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    padding: spacing.md,
  },
  list: {
    padding: spacing.md,
  },
  message: {
    color: colors.text,
    marginTop: spacing.xs,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  metric: {
    color: colors.text,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  screen: {
    flex: 1,
  },
  severity: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  source: {
    color: colors.textMuted,
    fontSize: 12,
  },
  spacer: {
    flex: 1,
  },
  statusLabel: {
    color: colors.text,
    fontWeight: "700",
  },
  statusRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
});
