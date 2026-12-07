import React from "react";
import { View, Text, Platform } from "react-native";
import {
  History,
  Clock,
  User,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldCheck,
  Wrench,
  Trash2,
  ArrowRight,
  Tag,
} from "lucide-react-native";
import { ActivityItem } from "../types";
import { useAppTheme } from "@/context/ThemeContext";

interface ActivityFeedProps {
  activities: ActivityItem[];
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ activities = [] }) => {
  const { isDark } = useAppTheme();

  if (!activities || activities.length === 0) {
    return (
      <View
        style={{
          backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: isDark ? "#2E2E33" : "#E2E8F0",
          padding: 16,
          marginBottom: 30,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <History size={20} color="#94A3B8" />
        <Text
          style={{
            fontSize: 12.5,
            fontWeight: "700",
            color: isDark ? "#FFFFFF" : "#0F172A",
            marginTop: 6,
          }}
        >
          No Activity Logged
        </Text>
        <Text style={{ fontSize: 10.5, color: "#94A3B8", marginTop: 1 }}>
          New dispatches, audits, and inspections will appear here.
        </Text>
      </View>
    );
  }

  const formatActivityDate = (dateStr: string | Date) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return String(dateStr);
      const day = d.getDate().toString().padStart(2, "0");
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const month = months[d.getMonth()];
      const year = d.getFullYear();
      let hours = d.getHours();
      const minutes = d.getMinutes().toString().padStart(2, "0");
      const ampm = hours >= 12 ? "pm" : "am";
      hours = hours % 12 || 12;
      return `${day} ${month} ${year}, ${hours}:${minutes} ${ampm}`;
    } catch {
      return String(dateStr);
    }
  };

  const getActionMeta = (action: string) => {
    const act = (action || "").toLowerCase();

    if (act.includes("issued") || act.includes("delivery") || act.includes("dispatch")) {
      return {
        label: "Tool Issued",
        Icon: ArrowUpRight,
        color: "#2563EB",
        bg: isDark ? "rgba(37, 99, 235, 0.15)" : "#EFF6FF",
        border: isDark ? "rgba(37, 99, 235, 0.3)" : "#BFDBFE",
      };
    }

    if (act.includes("returned") || act.includes("return")) {
      return {
        label: "Returned",
        Icon: ArrowDownLeft,
        color: "#059669",
        bg: isDark ? "rgba(5, 150, 105, 0.15)" : "#ECFDF5",
        border: isDark ? "rgba(5, 150, 105, 0.3)" : "#A7F3D0",
      };
    }

    if (act.includes("extended") || act.includes("life") || act.includes("inspection")) {
      return {
        label: "QA Extended",
        Icon: ShieldCheck,
        color: "#7C3AED",
        bg: isDark ? "rgba(124, 58, 237, 0.15)" : "#F5F3FF",
        border: isDark ? "rgba(124, 58, 237, 0.3)" : "#DDD6FE",
      };
    }

    if (act.includes("scrap")) {
      return {
        label: "Scrapped",
        Icon: Trash2,
        color: "#E11D48",
        bg: isDark ? "rgba(225, 29, 72, 0.15)" : "#FFF1F2",
        border: isDark ? "rgba(225, 29, 72, 0.3)" : "#FECDD3",
      };
    }

    if (act.includes("repair")) {
      return {
        label: "Repair",
        Icon: Wrench,
        color: "#D97706",
        bg: isDark ? "rgba(217, 119, 6, 0.15)" : "#FFFBEB",
        border: isDark ? "rgba(217, 119, 6, 0.3)" : "#FDE68A",
      };
    }

    return {
      label: action,
      Icon: History,
      color: "#64748B",
      bg: isDark ? "#262626" : "#F1F5F9",
      border: isDark ? "#333333" : "#E2E8F0",
    };
  };

  const renderMovementDetails = (details: string) => {
    if (!details) return null;

    const arrowPattern = /From:\s*([^-]+)\s*->\s*To:\s*([^()]+)(?:\s*\(([^)]+)\))?/i;
    const match = details.match(arrowPattern);

    if (match) {
      const from = match[1]?.trim();
      const to = match[2]?.trim();
      const ref = match[3]?.trim();

      return (
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 5, marginTop: 4 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: isDark ? "#262626" : "#F1F5F9",
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 5,
              borderWidth: 1,
              borderColor: isDark ? "#333333" : "#E2E8F0",
            }}
          >
            <Text style={{ fontSize: 9, fontWeight: "800", color: "#94A3B8", marginRight: 3 }}>
              FROM:
            </Text>
            <Text style={{ fontSize: 10, fontWeight: "700", color: isDark ? "#FFFFFF" : "#0F172A" }}>
              {from}
            </Text>
          </View>

          <ArrowRight size={10} color="#94A3B8" />

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: isDark ? "#262626" : "#F1F5F9",
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 5,
              borderWidth: 1,
              borderColor: isDark ? "#333333" : "#E2E8F0",
            }}
          >
            <Text style={{ fontSize: 9, fontWeight: "800", color: "#94A3B8", marginRight: 3 }}>
              TO:
            </Text>
            <Text style={{ fontSize: 10, fontWeight: "700", color: isDark ? "#FFFFFF" : "#0F172A" }}>
              {to}
            </Text>
          </View>

          {ref && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: isDark ? "rgba(37, 99, 235, 0.15)" : "#EFF6FF",
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 5,
                borderWidth: 1,
                borderColor: isDark ? "rgba(37, 99, 235, 0.3)" : "#BFDBFE",
                gap: 3,
              }}
            >
              <Tag size={9} color="#2563EB" />
              <Text
                style={{
                  fontSize: 9.5,
                  fontWeight: "700",
                  fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
                  color: isDark ? "#93C5FD" : "#1D4ED8",
                }}
              >
                {ref}
              </Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <Text
        style={{
          fontSize: 10.5,
          color: isDark ? "#CBD5E1" : "#475569",
          marginTop: 3,
          lineHeight: 14,
        }}
      >
        {details}
      </Text>
    );
  };

  return (
    <View
      style={{
        backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: isDark ? "#2E2E33" : "#E2E8F0",
        padding: 13,
        marginBottom: 30,
        overflow: "hidden",
      }}
    >
      {/* Header matching Web */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, marginRight: 8 }}>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              backgroundColor: "#6366F1",
              alignItems: "center",
              justifyContent: "center",
              shadowColor: "#6366F1",
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.3,
              shadowRadius: 2,
              elevation: 2,
            }}
          >
            <History size={16} color="#FFFFFF" />
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 13.5,
                fontWeight: "800",
                color: isDark ? "#FFFFFF" : "#0F172A",
                letterSpacing: -0.2,
              }}
              numberOfLines={1}
            >
              Recent Operational Activity
            </Text>
            <Text
              style={{
                fontSize: 10,
                color: isDark ? "#94A3B8" : "#64748B",
                marginTop: 1,
              }}
              numberOfLines={1}
            >
              Audit trail of recent creation, issues, returns & inspections
            </Text>
          </View>
        </View>

        {/* Live Stream Pill */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5",
            borderWidth: 1,
            borderColor: isDark ? "rgba(16, 185, 129, 0.3)" : "#A7F3D0",
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 12,
          }}
        >
          <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: "#10B981" }} />
          <Text style={{ fontSize: 9.5, fontWeight: "700", color: "#059669" }}>
            Live Stream
          </Text>
        </View>
      </View>

      {/* Activities List */}
      <View style={{ gap: 8 }}>
        {activities.slice(0, 6).map((item, idx) => {
          const meta = getActionMeta(item.action);
          const ActionIcon = meta.Icon;

          return (
            <View
              key={item.id || idx}
              style={{
                backgroundColor: isDark ? "#262626" : "#F8FAFC",
                borderRadius: 12,
                padding: 10,
                borderWidth: 1,
                borderColor: isDark ? "#333333" : "#F1F5F9",
              }}
            >
              {/* Top Row: Action Badge (left) + Timestamp (right) */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                {/* Action Badge */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor: meta.bg,
                    borderWidth: 1,
                    borderColor: meta.border,
                    paddingHorizontal: 7,
                    paddingVertical: 2.5,
                    borderRadius: 10,
                    flexShrink: 1,
                  }}
                >
                  <ActionIcon size={10} color={meta.color} />
                  <Text
                    style={{ fontSize: 9.5, fontWeight: "800", color: meta.color }}
                    numberOfLines={1}
                  >
                    {meta.label}
                  </Text>
                </View>

                {/* Date */}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 }}>
                  <Clock size={10} color="#94A3B8" />
                  <Text style={{ fontSize: 9.5, fontWeight: "600", color: isDark ? "#94A3B8" : "#64748B" }}>
                    {formatActivityDate(item.date)}
                  </Text>
                </View>
              </View>

              {/* Tool ID Row */}
              {Boolean(item.toolId) && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    marginTop: 6,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: "700", color: isDark ? "#94A3B8" : "#64748B" }}>
                    Tool ID:
                  </Text>
                  <View
                    style={{
                      backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                      borderWidth: 1,
                      borderColor: isDark ? "#333333" : "#E2E8F0",
                      borderRadius: 6,
                      paddingHorizontal: 6,
                      paddingVertical: 1.5,
                      flexShrink: 1,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: "800",
                        fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
                        color: isDark ? "#FFFFFF" : "#0F172A",
                      }}
                      numberOfLines={1}
                    >
                      {item.toolId}
                    </Text>
                  </View>
                </View>
              )}

              {/* Movement Details (From -> To with Ref) */}
              {renderMovementDetails(item.details)}

              {/* User Attribution */}
              {Boolean(item.user) && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3.5, marginTop: 4 }}>
                  <User size={9.5} color="#94A3B8" />
                  <Text style={{ fontSize: 9.5, fontWeight: "600", color: isDark ? "#94A3B8" : "#64748B" }}>
                    Logged by: <Text style={{ fontWeight: "700", color: isDark ? "#CBD5E1" : "#334155" }}>{item.user}</Text>
                  </Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default ActivityFeed;
