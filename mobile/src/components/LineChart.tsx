import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import { colors, spacing } from "../theme";

export interface ChartPoint {
  value: number;
  timestamp: string;
}

interface Props {
  title: string;
  unit?: string;
  points: ChartPoint[];
  color?: string;
  width?: number;
  height?: number;
}

const PADDING = 8;

/**
 * Minimal SVG sparkline for a sensor trend (oldest reading on the left).
 */
export function LineChart({
  title,
  unit,
  points,
  color = colors.accent,
  width = 320,
  height = 120,
}: Props) {
  const values = points.map((point) => point.value);
  const min = values.length > 0 ? Math.min(...values) : 0;
  const max = values.length > 0 ? Math.max(...values) : 0;
  const span = max - min || 1;
  const innerWidth = width - PADDING * 2;
  const innerHeight = height - PADDING * 2;

  const coords = points.map((point, index) => {
    const x =
      PADDING +
      (points.length > 1
        ? (index / (points.length - 1)) * innerWidth
        : innerWidth / 2);
    const y =
      PADDING + innerHeight - ((point.value - min) / span) * innerHeight;
    return { x, y };
  });

  const last = coords[coords.length - 1];
  const latest = values[values.length - 1];
  const suffix = unit ? ` ${unit}` : "";

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.latest}>
          {latest === undefined ? "—" : `${latest}${suffix}`}
        </Text>
      </View>

      {points.length === 0 ? (
        <Text style={styles.empty}>No readings yet</Text>
      ) : (
        <>
          <Svg width={width} height={height}>
            <Line
              x1={PADDING}
              y1={height - PADDING}
              x2={width - PADDING}
              y2={height - PADDING}
              stroke={colors.border}
              strokeWidth={1}
            />
            <Polyline
              points={coords.map(({ x, y }) => `${x},${y}`).join(" ")}
              fill="none"
              stroke={color}
              strokeWidth={2}
            />
            {last ? (
              <Circle cx={last.x} cy={last.y} r={3.5} fill={color} />
            ) : null}
          </Svg>
          <Text style={styles.range}>
            min {min}
            {suffix} · max {max}
            {suffix} · {points.length} readings
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  empty: {
    color: colors.textMuted,
    paddingVertical: spacing.md,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  latest: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  range: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  title: {
    color: colors.textMuted,
    fontSize: 13,
    textTransform: "uppercase",
  },
});
