import React, { useCallback } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { api } from "../api/client";
import { toNumber } from "../api/types";
import type { DeviceLatestData, DeviceTrend } from "../api/types";
import { useAuth, useAuthedRequest } from "../auth/AuthContext";
import { LineChart } from "../components/LineChart";
import type { ChartPoint } from "../components/LineChart";
import { EmptyState, ErrorState, LoadingState } from "../components/states";
import { useAsyncData } from "../hooks/useAsyncData";
import { colors, spacing } from "../theme";

interface Props {
  deviceId: string;
  onBack: () => void;
}

interface Loaded {
  latest: DeviceLatestData | null;
  trend: DeviceTrend | null;
}

/** Trends arrive newest-first; charts read left-to-right in time order. */
function toChartPoints<T>(
  rows: T[],
  value: (row: T) => string | number | null,
  timestamp: (row: T) => string,
): ChartPoint[] {
  return rows
    .slice()
    .reverse()
    .flatMap((row) => {
      const parsed = toNumber(value(row));
      return parsed === null
        ? []
        : [{ value: parsed, timestamp: timestamp(row) }];
    });
}

function formatValue(value: string | number | null, unit: string): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : `${parsed} ${unit}`;
}

export function DeviceDetailScreen({ deviceId, onBack }: Props) {
  const { session } = useAuth();
  const authed = useAuthedRequest();
  const token = session?.token ?? null;

  const fetchDevice = useCallback(async (): Promise<Loaded> => {
    if (!token) return { latest: null, trend: null };
    const [latest, trend] = await authed(() =>
      Promise.all([
        api.getLatestData(token, deviceId),
        api.getTrend(token, deviceId),
      ]),
    );
    return { latest, trend };
  }, [authed, deviceId, token]);

  const { data, error, loading, refreshing, refresh, retry } =
    useAsyncData(fetchDevice);

  const header = (
    <View style={styles.header}>
      <Pressable onPress={onBack} testID="back-button">
        <Text style={styles.back}>‹ Devices</Text>
      </Pressable>
      <Text style={styles.title}>{deviceId}</Text>
    </View>
  );

  if (error) {
    return (
      <View style={styles.screen}>
        {header}
        <ErrorState message={error} onRetry={retry} />
      </View>
    );
  }

  if (loading || !data) {
    return (
      <View style={styles.screen}>
        {header}
        <LoadingState label="Loading readings…" />
      </View>
    );
  }

  const { latest, trend } = data;
  const hasReadings =
    latest !== null && latest.latest_timestamp !== null
      ? true
      : trend !== null &&
        Object.values(trend.trend).some((rows) => rows.length > 0);

  const metrics: { label: string; value: string }[] = [
    {
      label: "Temperature",
      value: formatValue(latest?.latest_temperature ?? null, "°C"),
    },
    { label: "Pulse", value: formatValue(latest?.latest_pulse ?? null, "bpm") },
    { label: "Sound", value: formatValue(latest?.latest_sound ?? null, "dB") },
    { label: "Smoke", value: formatValue(latest?.latest_smoke ?? null, "ppm") },
    {
      label: "Propane",
      value: formatValue(latest?.latest_propane ?? null, "ppm"),
    },
    { label: "CO₂", value: formatValue(latest?.latest_co2 ?? null, "ppm") },
    {
      label: "Position",
      value:
        toNumber(latest?.latest_latitude ?? null) === null
          ? "—"
          : `${toNumber(latest?.latest_latitude ?? null)}, ${toNumber(latest?.latest_longitude ?? null)}`,
    },
    {
      label: "Last seen",
      value: latest?.latest_timestamp
        ? new Date(latest.latest_timestamp).toLocaleString()
        : "—",
    },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.accent}
          onRefresh={refresh}
        />
      }
    >
      {header}

      {!hasReadings ? (
        <EmptyState
          message={`No sensor data has been reported for ${deviceId} yet.`}
        />
      ) : (
        <>
          <View style={styles.grid}>
            {metrics.map((metric) => (
              <View key={metric.label} style={styles.metric}>
                <Text style={styles.metricLabel}>{metric.label}</Text>
                <Text style={styles.metricValue}>{metric.value}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Last 50 readings</Text>
          <LineChart
            title="Temperature"
            unit="°C"
            points={toChartPoints(
              trend?.trend.temperature ?? [],
              (row) => row.temperature,
              (row) => row.created_at,
            )}
          />
          <LineChart
            title="Pulse"
            unit="bpm"
            color={colors.critical}
            points={toChartPoints(
              trend?.trend.pulse ?? [],
              (row) => row.pulse,
              (row) => row.created_at,
            )}
          />
          <LineChart
            title="Sound"
            unit="dB"
            color={colors.warning}
            points={toChartPoints(
              trend?.trend.soundlevel ?? [],
              (row) => row.sound,
              (row) => row.created_at,
            )}
          />
          <LineChart
            title="CO₂"
            unit="ppm"
            color={colors.success}
            points={toChartPoints(
              trend?.trend.airquality ?? [],
              (row) => row.co2,
              (row) => row.created_at,
            )}
          />
          <LineChart
            title="Smoke"
            unit="ppm"
            points={toChartPoints(
              trend?.trend.airquality ?? [],
              (row) => row.smoke,
              (row) => row.created_at,
            )}
          />
          <LineChart
            title="Propane"
            unit="ppm"
            color={colors.warning}
            points={toChartPoints(
              trend?.trend.airquality ?? [],
              (row) => row.propane,
              (row) => row.created_at,
            )}
          />
          <LineChart
            title="Latitude"
            color={colors.success}
            points={toChartPoints(
              trend?.trend.position ?? [],
              (row) => row.latitude,
              (row) => row.created_at,
            )}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  back: {
    color: colors.accent,
    fontSize: 16,
  },
  content: {
    padding: spacing.md,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  metric: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexGrow: 1,
    minWidth: 140,
    padding: spacing.md,
  },
  metricLabel: {
    color: colors.textMuted,
    fontSize: 12,
    textTransform: "uppercase",
  },
  metricValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "700",
    marginTop: spacing.xs,
  },
  screen: {
    flex: 1,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "800",
  },
});
