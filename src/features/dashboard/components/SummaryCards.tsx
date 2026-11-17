import React from "react";
import { View, Text, Platform, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import {
  Wrench,
  CheckCircle2,
  Truck,
  Hammer,
  HelpCircle,
  Archive,
  Activity,
} from "lucide-react-native";
import { SummaryCardsData } from "../types";
import { useAppTheme } from "@/context/ThemeContext";

interface SummaryCardsProps {
  data: SummaryCardsData;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ data }) => {
  const router = useRouter();
  const { isDark } = useAppTheme();

  const total = data.totalTools || 1;
  const available = data.available || 0;
  const moving = (data.moving ?? data.inTransit) || 0;
  const repair = (data.repair ?? data.damagedRepair) || 0;
  const missing = data.missing || 0;
  const scrap = data.scrap || 0;

  const availPct = Math.min(100, Math.max(0, (available / total) * 100));
  const movPct = Math.min(100, Math.max(0, (moving / total) * 100));
  const repPct = Math.min(100, Math.max(0, (repair / total) * 100));
  const misPct = Math.min(100, Math.max(0, (missing / total) * 100));
  const scrPct = Math.min(100, Math.max(0, (scrap / total) * 100));

  const cards = [
    {
      key: "totalTools",
      title: "Total Tools",
      count: data.totalTools || 0,
      subtext: "100% Registered",
      filterVal: "All",
      icon: Wrench,
      iconBg: "#2563EB",
      textColor: isDark ? "#60A5FA" : "#1D4ED8",
      borderColor: isDark ? "rgba(59, 130, 246, 0.4)" : "#BFDBFE",
      cardBg: isDark ? "rgba(30, 58, 138, 0.18)" : "#EFF6FF",
      webGradient: isDark
        ? "linear-gradient(135deg, rgba(37, 99, 235, 0.22) 0%, rgba(30, 41, 59, 0.95) 100%)"
        : "linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 100%)",
      badgeText: "Enterprise Total",
      badgeBg: isDark ? "rgba(37, 99, 235, 0.2)" : "#DBEAFE",
      badgeBorder: isDark ? "rgba(59, 130, 246, 0.4)" : "#BFDBFE",
      badgeTextCol: isDark ? "#93C5FD" : "#1D4ED8",
    },
    {
      key: "available",
      title: "Available",
      count: available,
      subtext: `${availPct.toFixed(1)}% of fleet`,
      filterVal: "Available",
      icon: CheckCircle2,
      iconBg: "#10B981",
      textColor: isDark ? "#34D399" : "#047857",
      borderColor: isDark ? "rgba(16, 185, 129, 0.4)" : "#A7F3D0",
      cardBg: isDark ? "rgba(6, 78, 59, 0.18)" : "#ECFDF5",
      webGradient: isDark
        ? "linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(30, 41, 59, 0.95) 100%)"
        : "linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)",
      badgeText: "Ready for Deployment",
      badgeBg: isDark ? "rgba(16, 185, 129, 0.2)" : "#D1FAE5",
      badgeBorder: isDark ? "rgba(16, 185, 129, 0.4)" : "#A7F3D0",
      badgeTextCol: isDark ? "#6EE7B7" : "#065F46",
    },
    {
      key: "moving",
      title: "In Transit / Moving",
      count: moving,
      subtext: "Active Gate Pass",
      filterVal: "Moving",
      icon: Truck,
      iconBg: "#06B6D4",
      textColor: isDark ? "#38BDF8" : "#0284C7",
      borderColor: isDark ? "rgba(6, 182, 212, 0.4)" : "#A5F3FC",
      cardBg: isDark ? "rgba(22, 78, 99, 0.18)" : "#ECFEFF",
      webGradient: isDark
        ? "linear-gradient(135deg, rgba(6, 182, 212, 0.22) 0%, rgba(30, 41, 59, 0.95) 100%)"
        : "linear-gradient(135deg, #ECFEFF 0%, #FFFFFF 100%)",
      badgeText: "Store/HUB Movement",
      badgeBg: isDark ? "rgba(6, 182, 212, 0.2)" : "#CFFAFE",
      badgeBorder: isDark ? "rgba(6, 182, 212, 0.4)" : "#A5F3FC",
      badgeTextCol: isDark ? "#7DD3FC" : "#0E7490",
    },
    {
      key: "repair",
      title: "Under Repair",
      count: repair,
      subtext: "Service Required",
      filterVal: "Repair",
      icon: Hammer,
      iconBg: "#F59E0B",
      textColor: isDark ? "#FBBF24" : "#B45309",
      borderColor: isDark ? "rgba(245, 158, 11, 0.4)" : "#FDE68A",
      cardBg: isDark ? "rgba(120, 53, 15, 0.18)" : "#FFFBEB",
      webGradient: isDark
        ? "linear-gradient(135deg, rgba(245, 158, 11, 0.22) 0%, rgba(30, 41, 59, 0.95) 100%)"
        : "linear-gradient(135deg, #FFFBEB 0%, #FFFFFF 100%)",
      badgeText: "Maintenance Queue",
      badgeBg: isDark ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7",
      badgeBorder: isDark ? "rgba(245, 158, 11, 0.4)" : "#FDE68A",
      badgeTextCol: isDark ? "#FCD34D" : "#92400E",
    },
    {
      key: "missing",
      title: "Reported Missing",
      count: missing,
      subtext: "Urgent Action",
      filterVal: "Missing",
      icon: HelpCircle,
      iconBg: isDark ? "#991B1B" : "#DC2626",
      textColor: isDark ? "#F87171" : "#991B1B",
      borderColor: isDark ? "rgba(220, 38, 38, 0.3)" : "#FECACA",
      cardBg: isDark ? "rgba(153, 27, 27, 0.12)" : "#FFF8F8",
      webGradient: isDark
        ? "linear-gradient(135deg, rgba(153, 27, 27, 0.18) 0%, rgba(30, 41, 59, 0.95) 100%)"
        : "linear-gradient(135deg, #FFF8F8 0%, #FFFFFF 100%)",
      badgeText: "Investigation Flag",
      badgeBg: isDark ? "rgba(153, 27, 27, 0.25)" : "#FEE2E2",
      badgeBorder: isDark ? "rgba(153, 27, 27, 0.35)" : "#FECACA",
      badgeTextCol: isDark ? "#FCA5A5" : "#991B1B",
    },
    {
      key: "scrap",
      title: "Scrapped / Disposed",
      count: scrap,
      subtext: "Disposal Manifest",
      filterVal: "Scrap",
      icon: Archive,
      iconBg: "#8B5CF6",
      textColor: isDark ? "#C084FC" : "#6D28D9",
      borderColor: isDark ? "rgba(139, 92, 246, 0.4)" : "#DDD6FE",
      cardBg: isDark ? "rgba(88, 28, 135, 0.18)" : "#FAF5FF",
      webGradient: isDark
        ? "linear-gradient(135deg, rgba(139, 92, 246, 0.22) 0%, rgba(30, 41, 59, 0.95) 100%)"
        : "linear-gradient(135deg, #FAF5FF 0%, #FFFFFF 100%)",
      badgeText: "Decommissioned",
      badgeBg: isDark ? "rgba(139, 92, 246, 0.2)" : "#EDE9FE",
      badgeBorder: isDark ? "rgba(139, 92, 246, 0.4)" : "#DDD6FE",
      badgeTextCol: isDark ? "#D8B4FE" : "#5B21B6",
    },
  ];

  return (
    <View style={{ marginBottom: 14 }}>
      {/* 6 High-Impact Summary Cards Grid (2 per row) */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 }}>
        {cards.map((card) => {
          const IconComponent = card.icon;

          const handlePress = () => {
            if (card.key === "scrap") {
              router.push({ pathname: "/scrap", params: { tab: "all" } } as any);
            } else {
              router.push({
                pathname: "/(tabs)/tools",
                params: card.filterVal !== "All" ? { status: card.filterVal } : {},
              } as any);
            }
          };

          return (
            <View key={card.key} style={{ width: "50%", padding: 4 }}>
              <TouchableOpacity
                activeOpacity={0.78}
                onPress={handlePress}
                style={[
                  {
                    backgroundColor: card.cardBg,
                    borderRadius: 14,
                    padding: 11,
                    borderWidth: 1,
                    borderColor: card.borderColor,
                    overflow: "hidden",
                    minHeight: 112,
                    justifyContent: "space-between",
                  },
                  Platform.select({
                    web: {
                      backgroundImage: card.webGradient,
                      cursor: "pointer",
                    } as any,
                  }),
                ]}
              >
                {/* Top Row: Uppercase Title & Solid Circular Icon Badge */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 4,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "800",
                      color: isDark ? "#CBD5E1" : "#475569",
                      textTransform: "uppercase",
                      letterSpacing: 0.4,
                      flex: 1,
                      lineHeight: 13,
                    }}
                    numberOfLines={2}
                  >
                    {card.title}
                  </Text>

                  {/* Solid Circular Icon Badge matching Web */}
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      backgroundColor: card.iconBg,
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      shadowColor: card.iconBg,
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.3,
                      shadowRadius: 2,
                      elevation: 2,
                    }}
                  >
                    <IconComponent size={13} color="#FFFFFF" strokeWidth={2.5} />
                  </View>
                </View>

                {/* Center Row: Bold Count and Subtext */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    marginTop: 6,
                    gap: 4,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 20,
                      fontWeight: "900",
                      color: isDark ? "#FFFFFF" : "#0F172A",
                      letterSpacing: -0.5,
                      lineHeight: 24,
                    }}
                  >
                    {card.count.toLocaleString()}
                  </Text>

                  <Text
                    style={{
                      fontSize: 9.5,
                      fontWeight: "600",
                      color: isDark ? "#94A3B8" : "#64748B",
                      textAlign: "right",
                      flexShrink: 1,
                    }}
                    numberOfLines={1}
                  >
                    {card.subtext}
                  </Text>
                </View>

                {/* Bottom Row: Pill Badge with Border */}
                <View style={{ marginTop: 6, alignSelf: "flex-start" }}>
                  <View
                    style={{
                      backgroundColor: card.badgeBg,
                      borderWidth: 1,
                      borderColor: card.badgeBorder,
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                      borderRadius: 12,
                      maxWidth: "100%",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 9,
                        fontWeight: "700",
                        color: card.badgeTextCol,
                      }}
                      numberOfLines={1}
                    >
                      {card.badgeText}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>

      {/* Fleet Allocation & Operational Health Distribution Strip (Matching Web) */}
      <View
        style={{
          marginTop: 6,
          backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
          borderRadius: 14,
          padding: 10,
          borderWidth: 1,
          borderColor: isDark ? "#2E2E33" : "#E2E8F0",
        }}
      >
        {/* Title & Total Units */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 6,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flex: 1, marginRight: 6 }}>
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: 5,
                backgroundColor: isDark ? "rgba(37, 99, 235, 0.2)" : "#EFF6FF",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Activity size={11} color="#2563EB" />
            </View>
            <Text
              style={{
                fontSize: 9.5,
                fontWeight: "800",
                color: isDark ? "#E2E8F0" : "#1E293B",
                textTransform: "uppercase",
                letterSpacing: 0.3,
                flexShrink: 1,
              }}
              numberOfLines={1}
            >
              Fleet Allocation & Health
            </Text>
          </View>
          <Text
            style={{
              fontSize: 9.5,
              fontWeight: "700",
              color: isDark ? "#94A3B8" : "#64748B",
            }}
          >
            ({(data.totalTools || 0).toLocaleString()} units)
          </Text>
        </View>

        {/* Legend row */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3.5 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#10B981" }} />
            <Text style={{ fontSize: 9, fontWeight: "600", color: isDark ? "#CBD5E1" : "#475569" }}>
              <Text style={{ fontWeight: "800", color: isDark ? "#FFFFFF" : "#0F172A" }}>{available.toLocaleString()}</Text> Available ({availPct.toFixed(1)}%)
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 3.5 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#06B6D4" }} />
            <Text style={{ fontSize: 9, fontWeight: "600", color: isDark ? "#CBD5E1" : "#475569" }}>
              <Text style={{ fontWeight: "800", color: isDark ? "#FFFFFF" : "#0F172A" }}>{moving}</Text> Moving
            </Text>
          </View>

          {missing > 0 && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 3.5 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#F43F5E" }} />
              <Text style={{ fontSize: 9, fontWeight: "600", color: isDark ? "#CBD5E1" : "#475569" }}>
                <Text style={{ fontWeight: "800", color: isDark ? "#FFFFFF" : "#0F172A" }}>{missing}</Text> Missing
              </Text>
            </View>
          )}

          {scrap > 0 && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 3.5 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#8B5CF6" }} />
              <Text style={{ fontSize: 9, fontWeight: "600", color: isDark ? "#CBD5E1" : "#475569" }}>
                <Text style={{ fontWeight: "800", color: isDark ? "#FFFFFF" : "#0F172A" }}>{scrap}</Text> Scrap
              </Text>
            </View>
          )}

          {repair > 0 && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 3.5 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#F59E0B" }} />
              <Text style={{ fontSize: 9, fontWeight: "600", color: isDark ? "#CBD5E1" : "#475569" }}>
                <Text style={{ fontWeight: "800", color: isDark ? "#FFFFFF" : "#0F172A" }}>{repair}</Text> Repair
              </Text>
            </View>
          )}
        </View>

        {/* Multi-Segment Rounded Progress Bar */}
        <View
          style={{
            height: 7,
            borderRadius: 4,
            backgroundColor: isDark ? "#262626" : "#F1F5F9",
            flexDirection: "row",
            overflow: "hidden",
            gap: 1.5,
          }}
        >
          {availPct > 0 && (
            <View style={{ flex: Math.max(1, availPct), backgroundColor: "#10B981", borderRadius: 2 }} />
          )}
          {movPct > 0 && (
            <View style={{ flex: Math.max(1, movPct), backgroundColor: "#06B6D4", borderRadius: 2 }} />
          )}
          {repPct > 0 && (
            <View style={{ flex: Math.max(1, repPct), backgroundColor: "#F59E0B", borderRadius: 2 }} />
          )}
          {misPct > 0 && (
            <View style={{ flex: Math.max(1, misPct), backgroundColor: "#F43F5E", borderRadius: 2 }} />
          )}
          {scrPct > 0 && (
            <View style={{ flex: Math.max(1, scrPct), backgroundColor: "#8B5CF6", borderRadius: 2 }} />
          )}
        </View>
      </View>
    </View>
  );
};

export default SummaryCards;
