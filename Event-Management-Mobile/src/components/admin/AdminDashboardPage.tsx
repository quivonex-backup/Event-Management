import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  type PressableStateCallbackType,
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";

import { apiRequest } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";
import { ADMIN_MAX_WIDTH, getPagePadding } from "./adminUi";

/* -------------------------------------------------------------------------- */
/* Types and constants                                                        */
/* -------------------------------------------------------------------------- */

type Trend = {
  month: string;
  new_customers: number;
  new_suppliers: number;
  requests: number;
  connections: number;
  revenue: string | number;
};

type Dashboard = {
  users: Record<string, number>;
  suppliers: Record<string, number>;
  listings: Record<string, number>;
  subscriptions: Record<string, number>;
  requests: Record<string, number>;
  leads: Record<string, number>;
  support: Record<string, number>;
  reviews: Record<string, number | string | null>;
  to_do: Record<string, number>;
  revenue: Record<string, number | string>;
  trends: Trend[];
};

type AttentionKey =
  | "suppliers_to_review"
  | "listings_to_review"
  | "new_requests"
  | "unassigned_requests"
  | "tickets_to_answer";

type Props = {
  onNavigate?: (target: AttentionKey) => void;
};

type RecordLike = Record<string, number | string | null | undefined>;

type PressState = PressableStateCallbackType & {
  hovered?: boolean;
  focused?: boolean;
};

const metrics = [
  { key: "requests", label: "Requests" },
  { key: "revenue", label: "Revenue" },
  { key: "connections", label: "Connections" },
  { key: "new_customers", label: "Customers" },
  { key: "new_suppliers", label: "Suppliers" },
] as const;

type Metric = (typeof metrics)[number]["key"];

const groups = [
  { key: "requests", label: "Requests" },
  { key: "users", label: "Users" },
  { key: "suppliers", label: "Suppliers" },
  { key: "listings", label: "Listings" },
  { key: "subscriptions", label: "Subscriptions" },
  { key: "leads", label: "Leads" },
  { key: "support", label: "Support" },
] as const;

type Group = (typeof groups)[number]["key"];

const attentionItems: { key: AttentionKey; label: string }[] = [
  { key: "suppliers_to_review", label: "Suppliers to review" },
  { key: "listings_to_review", label: "Listings to review" },
  { key: "new_requests", label: "New requests" },
  { key: "unassigned_requests", label: "Unassigned requests" },
  { key: "tickets_to_answer", label: "Tickets to answer" },
];

const metricColors: Record<Metric, string> = {
  requests: "#4F46E5",
  revenue: "#059669",
  connections: "#DB2777",
  new_customers: "#0284C7",
  new_suppliers: "#D97706",
};

const palette = [
  "#4F46E5",
  "#059669",
  "#D97706",
  "#DB2777",
  "#0284C7",
  "#7C3AED",
];

const MAX_PAGE_WIDTH = ADMIN_MAX_WIDTH;
const GAP = 12;
const PLOT_HEIGHT = 150;
const CURRENCY = "₹";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function numeric(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function format(value: unknown): string {
  if (value === undefined || value === null) return "—";
  return numeric(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function compact(value: number): string {
  if (value >= 10000000) return `${+(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `${+(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `${+(value / 1000).toFixed(1)}K`;
  return format(value);
}

function niceMax(value: number): number {
  if (value <= 2) return 2;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const step = [1, 2, 4, 6, 8, 10].find((s) => s * magnitude >= value) ?? 10;
  return step * magnitude;
}

function readable(value: string): string {
  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function monthText(value: string, withYear = false): string {
  const date = new Date(`${value}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: withYear ? "numeric" : undefined,
  });
}

function headline(record: RecordLike | undefined): number {
  if (!record) return 0;
  if ("total" in record) return numeric(record.total);

  return Object.values(record).reduce<number>(
    (sum, value) => sum + numeric(value),
    0,
  );
}

function revenueTotal(record: RecordLike): number {
  const key = ["total", "all_time", "this_month"].find((k) => k in record);
  return numeric(key ? record[key] : Object.values(record)[0]);
}

function changeOf(values: number[]): number | null {
  if (values.length < 2) return null;

  const previous = values[values.length - 2];
  const last = values[values.length - 1];

  if (previous === 0) return last === 0 ? 0 : null;
  return ((last - previous) / previous) * 100;
}

function isActive(state: PressableStateCallbackType): boolean {
  const { pressed, hovered, focused } = state as PressState;
  return pressed || Boolean(hovered) || Boolean(focused);
}

/* -------------------------------------------------------------------------- */
/* Building blocks                                                            */
/* -------------------------------------------------------------------------- */

function useEntrance(delay = 0, duration = 420) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });

    animation.start();
    return () => animation.stop();
  }, [delay, duration, progress]);

  return progress;
}

function FadeIn({
  delay = 0,
  style,
  children,
}: {
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const progress = useEntrance(delay);
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
  });

  return (
    <Animated.View
      style={[style, { opacity: progress, transform: [{ translateY }] }]}
    >
      {children}
    </Animated.View>
  );
}

function GrowHeight({
  to,
  style,
}: {
  to: number;
  style: StyleProp<ViewStyle>;
}) {
  const progress = useEntrance(0, 550);
  const height = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, to],
  });

  return <Animated.View style={[style, { height }]} />;
}

function GrowWidth({
  pct,
  style,
}: {
  pct: number;
  style: StyleProp<ViewStyle>;
}) {
  const progress = useEntrance(0, 550);
  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", `${pct}%`],
  });

  return <Animated.View style={[style, { width }]} />;
}

function Card({
  title,
  subtitle,
  rightSlot,
  style,
  children,
}: {
  title: string;
  subtitle?: string;
  rightSlot?: ReactNode;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      <View style={styles.cardHead}>
        <View style={styles.flex}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { color: colors.text }]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.caption, { color: colors.muted }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot ?? null}
      </View>
      {children}
    </View>
  );
}

function Chips<T extends string | number>({
  options,
  value,
  onChange,
  color,
}: {
  color: string;
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const selected = option.key === value;

        return (
          <Pressable
            key={String(option.key)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.key)}
            style={(state) => [
              styles.chip,
              {
                backgroundColor: selected ? color : "transparent",
                borderColor:
                  selected || isActive(state) ? color : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: selected ? "#FFFFFF" : colors.text },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Charts                                                                     */
/* -------------------------------------------------------------------------- */

/** Compact Bar or Area/Line Chart for a selected metric. */
function ActivityChart({
  rows,
  metric,
  mode,
}: {
  rows: Trend[];
  metric: Metric;
  mode: "bar" | "area";
}) {
  const { colors } = useTheme();
  const [month, setMonth] = useState<string | null>(null);

  if (rows.length === 0) {
    return (
      <Text style={[styles.caption, { color: colors.muted }]}>
        No monthly activity available.
      </Text>
    );
  }

  const selected =
    rows.find((row) => row.month === month) ?? rows[rows.length - 1];
  const maximum = niceMax(Math.max(...rows.map((row) => numeric(row[metric]))));
  const prefix = metric === "revenue" ? CURRENCY : "";
  const strokeColor = metricColors[metric];

  if (mode === "area") {
    const svgW = 320;
    const svgH = PLOT_HEIGHT;
    const padX = 14;
    const padY = 12;
    const usableW = svgW - padX * 2;
    const usableH = svgH - padY * 2;

    const coords = rows.map((row, idx) => {
      const value = Math.max(0, numeric(row[metric]));
      const x =
        rows.length === 1
          ? svgW / 2
          : padX + (idx / (rows.length - 1)) * usableW;
      const y = padY + usableH - (value / maximum) * usableH;
      return { x, y, value, row };
    });

    const linePath = coords
      .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");

    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(svgH - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(svgH - padY).toFixed(1)} Z`
        : "";

    return (
      <View style={styles.chartWrap}>
        <View style={[styles.selection, { backgroundColor: colors.soft }]}>
          <Text style={[styles.caption, { color: colors.muted }]}>
            {monthText(selected.month, true)}
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.rowValue, { color: strokeColor }]}
          >
            {prefix}
            {format(selected[metric])}
          </Text>
        </View>

        <View style={styles.chartRow}>
          <View style={styles.yAxis}>
            {[1, 0.5, 0].map((fraction) => (
              <Text
                key={fraction}
                style={[styles.axisText, { color: colors.muted }]}
              >
                {compact(maximum * fraction)}
              </Text>
            ))}
          </View>

          <View style={styles.areaCol}>
            <Svg
              width="100%"
              height={PLOT_HEIGHT}
              viewBox={`0 0 ${svgW} ${svgH}`}
              preserveAspectRatio="none"
            >
              <Defs>
                <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={strokeColor} stopOpacity={0.35} />
                  <Stop offset="100%" stopColor={strokeColor} stopOpacity={0.03} />
                </LinearGradient>
              </Defs>

              {[0, 0.5, 1].map((fraction) => {
                const y = padY + usableH * fraction;
                return (
                  <Line
                    key={fraction}
                    x1={0}
                    y1={y}
                    x2={svgW}
                    y2={y}
                    stroke={colors.border}
                    strokeWidth={1}
                  />
                );
              })}

              {areaPath ? <Path d={areaPath} fill="url(#areaGrad)" /> : null}
              {linePath ? (
                <Path
                  d={linePath}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}

              {coords.map((pt) => {
                const isSelected = pt.row.month === selected.month;
                return (
                  <Circle
                    key={pt.row.month}
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5.5 : 3.5}
                    fill={isSelected ? colors.surface : strokeColor}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 3 : 1.5}
                  />
                );
              })}
            </Svg>

            <View style={styles.areaMonths}>
              {rows.map((row) => {
                const isSelected = row.month === selected.month;
                return (
                  <Pressable
                    key={row.month}
                    accessibilityRole="button"
                    accessibilityLabel={`${monthText(row.month, true)}: ${prefix}${format(row[metric])}`}
                    onPress={() => setMonth(row.month)}
                    style={styles.areaMonthBtn}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.axisText,
                        {
                          color: isSelected ? strokeColor : colors.muted,
                          fontWeight: isSelected ? "700" : "400",
                        },
                      ]}
                    >
                      {monthText(row.month)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.chartWrap}>
      <View style={[styles.selection, { backgroundColor: colors.soft }]}>
        <Text style={[styles.caption, { color: colors.muted }]}>
          {monthText(selected.month, true)}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.rowValue, { color: strokeColor }]}
        >
          {prefix}
          {format(selected[metric])}
        </Text>
      </View>

      <View style={styles.chartRow}>
        <View style={styles.yAxis}>
          {[1, 0.5, 0].map((fraction) => (
            <Text
              key={fraction}
              style={[styles.axisText, { color: colors.muted }]}
            >
              {compact(maximum * fraction)}
            </Text>
          ))}
        </View>

        <View style={styles.plot}>
          {[0, 0.5, 1].map((fraction) => (
            <View
              key={fraction}
              style={[
                styles.gridLine,
                {
                  top: 8 + PLOT_HEIGHT * fraction,
                  backgroundColor: colors.border,
                },
              ]}
            />
          ))}

          {rows.map((row) => {
            const value = Math.max(0, numeric(row[metric]));
            const isSelected = row.month === selected.month;

            return (
              <Pressable
                key={row.month}
                accessibilityRole="button"
                accessibilityLabel={`${monthText(row.month, true)}: ${prefix}${format(value)}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => setMonth(row.month)}
                style={styles.column}
              >
                {(state) => (
                  <>
                    <View style={styles.barArea}>
                      <GrowHeight
                        key={`${metric}-${value}`}
                        to={(value / maximum) * PLOT_HEIGHT}
                        style={[
                          styles.bar,
                          {
                            backgroundColor: strokeColor,
                            opacity: isSelected || isActive(state) ? 1 : 0.48,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.axisText,
                        styles.monthLabel,
                        {
                          color: isSelected ? strokeColor : colors.muted,
                          fontWeight: isSelected ? "700" : "400",
                        },
                      ]}
                    >
                      {monthText(row.month)}
                    </Text>
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/** Interactive SVG Donut / Circle Chart for category distribution. */
function DonutChart({
  record,
  skip,
}: {
  record: RecordLike | undefined;
  skip: string[];
}) {
  const { colors } = useTheme();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const entries = Object.entries(record ?? {})
    .filter(([key]) => key !== "total" && !skip.includes(key))
    .map(([key, value], index) => ({
      key,
      label: readable(key),
      value: Math.max(0, numeric(value)),
      color: palette[index % palette.length],
    }));

  const total = entries.reduce((sum, item) => sum + item.value, 0);
  const activeItem =
    entries.find((item) => item.key === selectedKey) ?? null;

  const size = 156;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <View style={styles.donutWrap}>
      <View style={styles.donutRingWrap}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={colors.soft}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {total > 0
              ? entries.map((item) => {
                  if (item.value <= 0) return null;
                  const fraction = item.value / total;
                  const segLength = fraction * circumference;
                  const dashArray = `${Math.max(0, segLength - 2)} ${circumference}`;
                  const dashOffset = -cumulativeOffset;
                  cumulativeOffset += segLength;

                  const isSelected = activeItem?.key === item.key;

                  return (
                    <Circle
                      key={item.key}
                      cx={size / 2}
                      cy={size / 2}
                      r={radius}
                      stroke={item.color}
                      strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                      strokeDasharray={dashArray}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="butt"
                      opacity={
                        activeItem && !isSelected ? 0.35 : 1
                      }
                      fill="none"
                      onPress={() =>
                        setSelectedKey((prev) =>
                          prev === item.key ? null : item.key,
                        )
                      }
                    />
                  );
                })
              : null}
          </G>
        </Svg>

        <View pointerEvents="none" style={styles.donutCenter}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              styles.donutCenterValue,
              { color: activeItem ? activeItem.color : colors.text },
            ]}
          >
            {activeItem ? format(activeItem.value) : format(total)}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.donutCenterLabel, { color: colors.muted }]}
          >
            {activeItem
              ? `${((activeItem.value / (total || 1)) * 100).toFixed(0)}% · ${activeItem.label}`
              : "Total"}
          </Text>
        </View>
      </View>

      <View style={styles.donutLegend}>
        {entries.length === 0 ? (
          <Text style={[styles.caption, { color: colors.muted }]}>
            No distribution data yet.
          </Text>
        ) : (
          entries.map((item) => {
            const pct = total > 0 ? (item.value / total) * 100 : 0;
            const isSelected = activeItem?.key === item.key;

            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() =>
                  setSelectedKey((prev) =>
                    prev === item.key ? null : item.key,
                  )
                }
                style={(state) => [
                  styles.legendRow,
                  {
                    backgroundColor: isSelected
                      ? colors.soft
                      : isActive(state)
                        ? colors.soft
                        : "transparent",
                    borderColor: isSelected ? item.color : "transparent",
                  },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.legendLabel,
                    {
                      color: colors.text,
                      fontWeight: isSelected ? "700" : "500",
                    },
                  ]}
                >
                  {item.label}
                </Text>
                <Text style={[styles.legendVal, { color: colors.text }]}>
                  {format(item.value)}
                </Text>
                <Text style={[styles.legendPct, { color: colors.muted }]}>
                  {pct.toFixed(0)}%
                </Text>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

/** Dual-series comparison chart (Requests vs Connections OR Customers vs Suppliers). */
function ComparisonLineChart({
  rows,
  mode,
}: {
  rows: Trend[];
  mode: "pipeline" | "growth";
}) {
  const { colors } = useTheme();
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  if (rows.length === 0) {
    return (
      <Text style={[styles.caption, { color: colors.muted }]}>
        No comparison data available.
      </Text>
    );
  }

  const seriesA =
    mode === "pipeline"
      ? { key: "requests" as const, label: "Requests", color: "#4F46E5" }
      : { key: "new_customers" as const, label: "Customers", color: "#0284C7" };

  const seriesB =
    mode === "pipeline"
      ? { key: "connections" as const, label: "Connections", color: "#059669" }
      : { key: "new_suppliers" as const, label: "Suppliers", color: "#D97706" };

  const selected =
    rows.find((r) => r.month === selectedMonth) ?? rows[rows.length - 1];

  const maxVal = niceMax(
    Math.max(
      ...rows.map((r) => Math.max(numeric(r[seriesA.key]), numeric(r[seriesB.key]))),
    ),
  );

  const svgW = 320;
  const svgH = 136;
  const padX = 14;
  const padY = 12;
  const usableW = svgW - padX * 2;
  const usableH = svgH - padY * 2;

  const pointsFor = (key: keyof Trend) =>
    rows.map((row, idx) => {
      const value = Math.max(0, numeric(row[key]));
      const x =
        rows.length === 1
          ? svgW / 2
          : padX + (idx / (rows.length - 1)) * usableW;
      const y = padY + usableH - (value / maxVal) * usableH;
      return { x, y, value, month: row.month };
    });

  const ptsA = pointsFor(seriesA.key);
  const ptsB = pointsFor(seriesB.key);

  const pathOf = (pts: { x: number; y: number }[]) =>
    pts
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");

  return (
    <View style={styles.chartWrap}>
      <View style={styles.compLegendRow}>
        <View style={[styles.compPill, { backgroundColor: colors.soft }]}>
          <View style={[styles.dot, { backgroundColor: seriesA.color }]} />
          <Text style={[styles.caption, { color: colors.text, fontWeight: "600" }]}>
            {seriesA.label}: {format(selected[seriesA.key])}
          </Text>
        </View>

        <View style={[styles.compPill, { backgroundColor: colors.soft }]}>
          <View style={[styles.dot, { backgroundColor: seriesB.color }]} />
          <Text style={[styles.caption, { color: colors.text, fontWeight: "600" }]}>
            {seriesB.label}: {format(selected[seriesB.key])}
          </Text>
        </View>

        <Text style={[styles.caption, { color: colors.muted, marginLeft: "auto" }]}>
          {monthText(selected.month, true)}
        </Text>
      </View>

      <View style={styles.chartRow}>
        <View style={[styles.yAxis, { height: svgH }]}>
          {[1, 0.5, 0].map((fraction) => (
            <Text
              key={fraction}
              style={[styles.axisText, { color: colors.muted }]}
            >
              {compact(maxVal * fraction)}
            </Text>
          ))}
        </View>

        <View style={styles.areaCol}>
          <Svg
            width="100%"
            height={svgH}
            viewBox={`0 0 ${svgW} ${svgH}`}
            preserveAspectRatio="none"
          >
            {[0, 0.5, 1].map((fraction) => {
              const y = padY + usableH * fraction;
              return (
                <Line
                  key={fraction}
                  x1={0}
                  y1={y}
                  x2={svgW}
                  y2={y}
                  stroke={colors.border}
                  strokeWidth={1}
                />
              );
            })}

            <Path
              d={pathOf(ptsA)}
              fill="none"
              stroke={seriesA.color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d={pathOf(ptsB)}
              fill="none"
              stroke={seriesB.color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {ptsA.map((pt) => {
              const active = pt.month === selected.month;
              return (
                <Circle
                  key={`a-${pt.month}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 5 : 3}
                  fill={active ? colors.surface : seriesA.color}
                  stroke={seriesA.color}
                  strokeWidth={2}
                />
              );
            })}
            {ptsB.map((pt) => {
              const active = pt.month === selected.month;
              return (
                <Circle
                  key={`b-${pt.month}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 5 : 3}
                  fill={active ? colors.surface : seriesB.color}
                  stroke={seriesB.color}
                  strokeWidth={2}
                />
              );
            })}
          </Svg>

          <View style={styles.areaMonths}>
            {rows.map((row) => {
              const isSelected = row.month === selected.month;
              return (
                <Pressable
                  key={row.month}
                  accessibilityRole="button"
                  onPress={() => setSelectedMonth(row.month)}
                  style={styles.areaMonthBtn}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.axisText,
                      {
                        color: isSelected ? colors.primary : colors.muted,
                        fontWeight: isSelected ? "700" : "400",
                      },
                    ]}
                  >
                    {monthText(row.month)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

/** Label, count and share bar for each status in a group. */
function Breakdown({
  record,
  skip,
}: {
  record: RecordLike | undefined;
  skip: string[];
}) {
  const { colors } = useTheme();
  const items = Object.entries(record ?? {}).filter(
    ([key]) => key !== "total" && !skip.includes(key),
  );
  const total = items.reduce(
    (sum, [, value]) => sum + Math.max(0, numeric(value)),
    0,
  );

  if (items.length === 0) {
    return (
      <Text style={[styles.caption, { color: colors.muted }]}>
        No data recorded yet.
      </Text>
    );
  }

  return (
    <View style={styles.breakdown}>
      {items.map(([key, value], index) => {
        const share = total ? (Math.max(0, numeric(value)) / total) * 100 : 0;

        return (
          <View key={key} style={styles.breakdownItem}>
            <View style={styles.between}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: palette[index % palette.length] },
                ]}
              />
              <Text style={[styles.rowLabel, { color: colors.text }]}>
                {readable(key)}
              </Text>
              <Text style={[styles.rowValue, { color: colors.text }]}>
                {format(value)}
              </Text>
              <Text style={[styles.share, { color: colors.muted }]}>
                {share.toFixed(0)}%
              </Text>
            </View>
            <View style={[styles.track, { backgroundColor: colors.soft }]}>
              <GrowWidth
                key={share}
                pct={share}
                style={[
                  styles.fill,
                  { backgroundColor: palette[index % palette.length] },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function AdminDashboardPage({ onNavigate }: Props = {}) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [pulling, setPulling] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [metric, setMetric] = useState<Metric>("requests");
  const [chartMode, setChartMode] = useState<"bar" | "area">("bar");
  const [compMode, setCompMode] = useState<"pipeline" | "growth">("pipeline");
  const [period, setPeriod] = useState<6 | 12>(6);
  const [group, setGroup] = useState<Group>("requests");
  const [pageWidth, setPageWidth] = useState(windowWidth);
  const [updatedAt, setUpdatedAt] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const result = await apiRequest<Dashboard>("admin/dashboard/", {
          session: "admin",
          signal: controller.signal,
        });

        if (
          !result?.users ||
          !result.to_do ||
          !result.revenue ||
          !result.listings ||
          !result.subscriptions ||
          !Array.isArray(result.trends)
        ) {
          throw new Error("Could not read dashboard data.");
        }

        if (!controller.signal.aborted) {
          setData(result);
          setUpdatedAt(
            new Date().toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load dashboard.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setPulling(false);
        }
      }
    }

    void loadDashboard();
    return () => controller.abort();
  }, [attempt]);

  const reload = () => setAttempt((value) => value + 1);

  /* Layout */
  const effectiveWidth = pageWidth || windowWidth;
  const padding = getPagePadding(effectiveWidth);
  const contentWidth = Math.max(
    260,
    Math.min(effectiveWidth, MAX_PAGE_WIDTH) - padding * 2,
  );
  const statColumns = contentWidth >= 720 ? 4 : 2;
  const twoColumns = contentWidth >= 740;

  /* Data */
  const trends = data?.trends.slice(-period) ?? [];
  const sum = (key: Metric) =>
    trends.reduce((total, row) => total + numeric(row[key]), 0);
  const requests = sum("requests");
  const rate = requests ? (sum("connections") / requests) * 100 : 0;
  const metricLabel = metrics.find((item) => item.key === metric)?.label ?? "";

  const stats: {
    label: string;
    metric: Metric;
    prefix: string;
    value: number;
  }[] = data
    ? [
        {
          label: "Total users",
          metric: "new_customers",
          prefix: "",
          value: headline(data.users),
        },
        {
          label: "Businesses",
          metric: "new_suppliers",
          prefix: "",
          value: headline(data.suppliers),
        },
        {
          label: "Revenue",
          metric: "revenue",
          prefix: CURRENCY,
          value: revenueTotal(data.revenue),
        },
        {
          label: "Requests",
          metric: "requests",
          prefix: "",
          value: headline(data.requests),
        },
      ]
    : [];

  const statRows: (typeof stats)[] = [];
  for (let i = 0; i < stats.length; i += statColumns) {
    statRows.push(stats.slice(i, i + statColumns));
  }

  const openTasks = attentionItems.reduce(
    (total, item) => total + numeric(data?.to_do[item.key]),
    0,
  );

  return (
    <ScrollView
      onLayout={(event) =>
        setPageWidth(Math.floor(event.nativeEvent.layout.width))
      }
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.page, { padding }]}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            reload();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* Header */}
      <View style={styles.between}>
        <View style={styles.flex}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            Dashboard
          </Text>
          <Text style={[styles.caption, { color: colors.muted }]}>
            {updatedAt ? `Updated at ${updatedAt}` : "Loading latest figures"}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: loading, disabled: loading }}
          disabled={loading}
          onPress={reload}
          style={(state) => [
            styles.button,
            {
              borderColor: colors.border,
              backgroundColor: isActive(state) ? colors.soft : colors.surface,
              opacity: loading ? 0.6 : 1,
            },
          ]}
        >
          <Text style={[styles.chipText, { color: colors.primary }]}>
            {loading ? "Refreshing…" : "Refresh"}
          </Text>
        </Pressable>
      </View>

      {error ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.card,
            { borderColor: colors.error, backgroundColor: colors.surface },
          ]}
        >
          <Text style={[styles.rowValue, { color: colors.error }]}>
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={reload}
            style={[styles.button, styles.start, { borderColor: colors.error }]}
          >
            <Text style={[styles.chipText, { color: colors.error }]}>
              Try again
            </Text>
          </Pressable>
        </View>
      ) : null}

      {!data && loading ? (
        <ActivityIndicator
          accessibilityLabel="Loading dashboard"
          size="large"
          color={colors.primary}
          style={styles.loader}
        />
      ) : null}

      {data ? (
        <>
          {/* Summary cards */}
          <View style={styles.statGrid}>
            {statRows.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.statRow}>
                {row.map((item, colIndex) => {
                  const index = rowIndex * statColumns + colIndex;
                  const selected = metric === item.metric;
                  const delta = changeOf(
                    data.trends.map((r) => numeric(r[item.metric])),
                  );

                  return (
                    <FadeIn
                      key={item.label}
                      delay={index * 70}
                      style={styles.statCell}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setMetric(item.metric)}
                        style={(state) => [
                          styles.stat,
                          styles.flex,
                          {
                            backgroundColor: colors.surface,
                            borderColor:
                              selected || isActive(state)
                                ? metricColors[item.metric]
                                : colors.border,
                            borderTopColor: metricColors[item.metric],
                            transform: [{ scale: state.pressed ? 0.97 : 1 }],
                          },
                        ]}
                      >
                        <Text style={[styles.caption, { color: colors.muted }]}>
                          {item.label}
                        </Text>
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          style={[
                            styles.statValue,
                            { color: metricColors[item.metric] },
                          ]}
                        >
                          {item.prefix}
                          {format(item.value)}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.caption,
                            {
                              color:
                                delta !== null && delta < 0
                                  ? colors.error
                                  : colors.muted,
                            },
                          ]}
                        >
                          {delta === null
                            ? "No comparison yet"
                            : `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta).toFixed(1)}% monthly`}
                        </Text>
                      </Pressable>
                    </FadeIn>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Row 1 Charts: Compact Monthly Activity (Bar/Area) + Circle/Donut Distribution */}
          <FadeIn
            delay={220}
            style={twoColumns ? styles.columns : styles.stack}
          >
            <Card
              title="Monthly activity"
              subtitle={`${metricLabel}: ${metric === "revenue" ? CURRENCY : ""}${format(
                sum(metric),
              )} in ${period}M · Rate ${rate.toFixed(1)}%`}
              rightSlot={
                <Chips
                  options={[
                    { key: "bar", label: "Bar" },
                    { key: "area", label: "Area" },
                  ]}
                  value={chartMode}
                  onChange={setChartMode}
                  color={metricColors[metric]}
                />
              }
              style={twoColumns ? { flex: 1.25 } : undefined}
            >
              <View style={styles.controls}>
                <Chips
                  options={metrics}
                  value={metric}
                  onChange={setMetric}
                  color={metricColors[metric]}
                />
                <Chips
                  options={[
                    { key: 6, label: "6M" },
                    { key: 12, label: "12M" },
                  ]}
                  value={period}
                  onChange={setPeriod}
                  color={metricColors[metric]}
                />
              </View>
              <ActivityChart rows={trends} metric={metric} mode={chartMode} />
            </Card>

            <Card
              title="Distribution"
              subtitle="Tap a slice or row to inspect"
              style={twoColumns ? { flex: 1 } : undefined}
            >
              <Chips
                options={groups}
                value={group}
                onChange={setGroup}
                color={palette[0]}
              />
              <DonutChart
                key={group}
                record={data[group]}
                skip={group === "requests" ? ["open"] : []}
              />
            </Card>
          </FadeIn>

          {/* Row 2: Dual-series Comparison Line Chart + Needs Attention */}
          <FadeIn
            delay={320}
            style={twoColumns ? styles.columns : styles.stack}
          >
            <Card
              title="Comparison trend"
              subtitle={
                compMode === "pipeline"
                  ? "Requests vs connections over time"
                  : "New customers vs suppliers over time"
              }
              rightSlot={
                <Chips
                  options={[
                    { key: "pipeline", label: "Pipeline" },
                    { key: "growth", label: "Growth" },
                  ]}
                  value={compMode}
                  onChange={setCompMode}
                  color={colors.primary}
                />
              }
              style={twoColumns ? styles.flex : undefined}
            >
              <ComparisonLineChart rows={trends} mode={compMode} />
            </Card>

            <Card
              title="Needs attention"
              subtitle={
                openTasks ? `${format(openTasks)} open` : "All caught up"
              }
              style={twoColumns ? styles.flex : undefined}
            >
              <View>
                {attentionItems.map((item, index) => {
                  const count = numeric(data.to_do[item.key]);

                  return (
                    <Pressable
                      key={item.key}
                      accessibilityRole={onNavigate ? "button" : undefined}
                      accessibilityLabel={`${item.label}: ${format(count)}`}
                      disabled={!onNavigate}
                      onPress={() => onNavigate?.(item.key)}
                      style={(state) => [
                        styles.task,
                        {
                          borderTopWidth: index ? StyleSheet.hairlineWidth : 0,
                          borderTopColor: colors.border,
                          backgroundColor: isActive(state)
                            ? colors.soft
                            : "transparent",
                        },
                      ]}
                    >
                      <Text style={[styles.rowLabel, { color: colors.text }]}>
                        {item.label}
                      </Text>
                      <Text
                        style={[
                          styles.badge,
                          {
                            color: count ? "#FFFFFF" : colors.muted,
                            backgroundColor: count
                              ? palette[index % palette.length]
                              : colors.soft,
                          },
                        ]}
                      >
                        {format(count)}
                      </Text>
                      {onNavigate ? (
                        <Text style={[styles.arrow, { color: colors.muted }]}>
                          ›
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          </FadeIn>

          {/* Row 3: Share Breakdown */}
          <FadeIn delay={400}>
            <Card
              title={`${groups.find((g) => g.key === group)?.label ?? "Category"} breakdown`}
              subtitle="Share across statuses"
            >
              <Breakdown
                key={`bar-${group}`}
                record={data[group]}
                skip={group === "requests" ? ["open"] : []}
              />
            </Card>
          </FadeIn>
        </>
      ) : null}
    </ScrollView>
  );
}

/* -------------------------------------------------------------------------- */
/* Styles                                                                     */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: MAX_PAGE_WIDTH,
    alignSelf: "center",
    gap: GAP,
  },
  flex: { flex: 1, minWidth: 0 },
  start: { alignSelf: "flex-start" },
  stack: { gap: GAP, width: "100%", minWidth: 0 },
  columns: { flexDirection: "row", alignItems: "stretch", gap: GAP },
  statGrid: { gap: GAP },
  statRow: { flexDirection: "row", alignItems: "stretch", gap: GAP },
  statCell: { flex: 1, minWidth: 0 },
  between: { flexDirection: "row", alignItems: "center", gap: 8 },
  loader: { marginTop: 48 },

  title: { fontSize: 22, fontWeight: "700" },
  cardTitle: { fontSize: 15, fontWeight: "700", lineHeight: 22 },
  caption: { fontSize: 12, lineHeight: 18 },

  card: {
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderRadius: 12,
    minWidth: 0,
    maxWidth: "100%",
  },
  cardHead: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
    minWidth: 0,
  },
  stat: {
    gap: 4,
    padding: 16,
    borderWidth: 1,
    borderTopWidth: 4,
    borderRadius: 12,
  },
  statValue: { fontSize: 24, fontWeight: "700", lineHeight: 32 },

  button: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 8,
  },
  controls: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    width: "100%",
    minWidth: 0,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flexShrink: 1,
    maxWidth: "100%",
  },
  chip: {
    minHeight: 32,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  chipText: { fontSize: 12, fontWeight: "600" },

  chartWrap: { gap: 10 },
  selection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  chartRow: { flexDirection: "row", gap: 8 },
  yAxis: {
    width: 38,
    height: PLOT_HEIGHT + 16,
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  axisText: { fontSize: 10, lineHeight: 16 },
  plot: { flex: 1, minWidth: 0, flexDirection: "row" },
  gridLine: { position: "absolute", left: 0, right: 0, height: 1 },
  column: { flex: 1, alignItems: "center" },
  barArea: {
    width: "100%",
    height: PLOT_HEIGHT,
    marginTop: 8,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  bar: {
    width: "55%",
    maxWidth: 28,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  monthLabel: { marginTop: 8 },

  areaCol: { flex: 1, minWidth: 0, gap: 4 },
  areaMonths: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  areaMonthBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 4,
  },

  donutWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingTop: 4,
  },
  donutRingWrap: {
    width: 156,
    height: 156,
    alignItems: "center",
    justifyContent: "center",
  },
  donutCenter: {
    position: "absolute",
    width: 96,
    alignItems: "center",
    justifyContent: "center",
  },
  donutCenterValue: {
    fontSize: 20,
    fontWeight: "800",
  },
  donutCenterLabel: {
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
  },
  donutLegend: {
    flex: 1,
    minWidth: 160,
    gap: 4,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  legendLabel: {
    flex: 1,
    fontSize: 12,
  },
  legendVal: {
    fontSize: 12,
    fontWeight: "700",
  },
  legendPct: {
    width: 32,
    textAlign: "right",
    fontSize: 11,
  },

  compLegendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  compPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },

  task: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 4,
  },
  rowLabel: { flex: 1, fontSize: 13 },
  rowValue: { fontSize: 13, fontWeight: "700" },
  badge: {
    minWidth: 36,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
  },
  arrow: { width: 10, fontSize: 18 },

  dot: { width: 8, height: 8, borderRadius: 4 },
  breakdown: { gap: 12 },
  breakdownItem: { gap: 6 },
  share: { width: 36, textAlign: "right", fontSize: 12 },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
});
