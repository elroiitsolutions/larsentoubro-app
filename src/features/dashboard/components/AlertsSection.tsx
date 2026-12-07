import React, { useState, useMemo, useEffect } from "react";
import { View, Text, TouchableOpacity, Platform, ScrollView } from "react-native";
import {
  AlertTriangle,
  ShieldAlert,
  Clock,
  HelpCircle,
  Wrench,
  ChevronRight,
  Building2,
  Store,
  ChevronDown,
  ChevronUp,
} from "lucide-react-native";
import { AlertItem } from "../types";
import { useAppTheme } from "@/context/ThemeContext";

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const getAutoClearLabel = (alert: AlertItem, nowMs: number): string | null => {
  const expiryMs = alert.expiresAt
    ? new Date(alert.expiresAt).getTime()
    : alert.date
    ? new Date(alert.date).getTime() + ONE_WEEK_MS
    : NaN;

  if (isNaN(expiryMs)) return null;
  const remainingMs = expiryMs - nowMs;
  if (remainingMs <= 0) return null;

  const remainingHours = Math.ceil(remainingMs / (60 * 60 * 1000));
  if (remainingHours < 24) {
    return `Auto-clears in ${remainingHours}h`;
  }
  const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  return `Auto-clears in ${remainingDays}d`;
};

interface AlertsSectionProps {
  alerts: AlertItem[];
  onAlertPress?: (alert: AlertItem) => void;
}

export const AlertsSection: React.FC<AlertsSectionProps> = ({
  alerts = [],
  onAlertPress,
}) => {
  const { theme, isDark } = useAppTheme();
  const [selectedTab, setSelectedTab] = useState<"all" | "missing" | "expired" | "other">("all");
  const [expanded, setExpanded] = useState(false);

  // Live clock tick (every 60s) so alerts crossing 7 days auto-delete in real time
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  // Exclude repair / damaged tools AND auto-delete alerts older than 1 week (7 days)
  const activeAlerts = useMemo(() => {
    const cutoff = now - ONE_WEEK_MS;
    return (alerts || []).filter((a) => {
      const t = (a.type || "").toLowerCase();
      const title = (a.title || "").toLowerCase();
      if (t.includes("repair") || t.includes("damaged") || title.includes("repair") || title.includes("damaged")) {
        return false;
      }
      if (a.expiresAt) {
        const expTime = new Date(a.expiresAt).getTime();
        if (!isNaN(expTime) && expTime <= now) return false;
      } else if (a.date) {
        const alertTime = new Date(a.date).getTime();
        if (!isNaN(alertTime) && alertTime < cutoff) return false;
      }
      return true;
    });
  }, [alerts, now]);

  // Group counts
  const counts = useMemo(() => {
    let missing = 0;
    let expired = 0;
    let other = 0;

    activeAlerts.forEach((a) => {
      const t = (a.type || "").toLowerCase();
      if (t.includes("missing")) {
        missing++;
      } else if (t.includes("expired")) {
        expired++;
      } else {
        other++;
      }
    });

    return { all: activeAlerts.length, missing, expired, other };
  }, [activeAlerts]);

  // Reset selected tab if its count drops to 0 after auto-expiry
  useEffect(() => {
    if (selectedTab === "missing" && counts.missing === 0) setSelectedTab("all");
    else if (selectedTab === "expired" && counts.expired === 0) setSelectedTab("all");
    else if (selectedTab === "other" && counts.other === 0) setSelectedTab("all");
  }, [selectedTab, counts]);

  // Filtered list
  const filteredAlerts = useMemo(() => {
    if (selectedTab === "missing") {
      return activeAlerts.filter((a) => (a.type || "").toLowerCase().includes("missing"));
    }
    if (selectedTab === "expired") {
      return activeAlerts.filter((a) => (a.type || "").toLowerCase().includes("expired"));
    }
    if (selectedTab === "other") {
      return activeAlerts.filter((a) => {
        const t = (a.type || "").toLowerCase();
        return !t.includes("missing") && !t.includes("expired");
      });
    }
    return activeAlerts;
  }, [activeAlerts, selectedTab]);

  const displayAlerts = expanded ? filteredAlerts : filteredAlerts.slice(0, 4);

  const getAlertTheme = (type: string, severity: string) => {
    const t = (type || "").toLowerCase();

    if (t.includes("missing")) {
      return {
        cardBg: isDark ? "#1C1919" : "#FFF8F8",
        borderColor: isDark ? "rgba(220, 38, 38, 0.22)" : "#FEE2E2",
        borderLeftColor: isDark ? "#EF4444" : "#d42020ff",
        iconBg: isDark ? "rgba(220, 38, 38, 0.18)" : "#FEE2E2",
        iconColor: isDark ? "#F87171" : "#DC2626",
        Icon: HelpCircle,
        badgeBg: isDark ? "rgba(220, 38, 38, 0.25)" : "#FEE2E2",
        badgeBorder: isDark ? "rgba(220, 38, 38, 0.35)" : "#FECACA",
        badgeText: isDark ? "#FCA5A5" : "#991B1B",
        badgeLabel: "CRITICAL MISSING",
      };
    }

    if (t.includes("expired")) {
      return {
        cardBg: isDark ? "#1C1B18" : "#FFFDF5",
        borderColor: isDark ? "rgba(245, 158, 11, 0.22)" : "#FEF3C7",
        borderLeftColor: isDark ? "#F59E0B" : "#D97706",
        iconBg: isDark ? "rgba(245, 158, 11, 0.18)" : "#FEF3C7",
        iconColor: isDark ? "#FCD34D" : "#D97706",
        Icon: AlertTriangle,
        badgeBg: isDark ? "rgba(245, 158, 11, 0.25)" : "#FEF3C7",
        badgeBorder: isDark ? "rgba(245, 158, 11, 0.35)" : "#FDE68A",
        badgeText: isDark ? "#FCD34D" : "#92400E",
        badgeLabel: "VALIDITY EXPIRED",
      };
    }

    if (t.includes("inspection")) {
      return {
        cardBg: isDark ? "#191B1F" : "#F8FAFC",
        borderColor: isDark ? "rgba(59, 130, 246, 0.22)" : "#DBEAFE",
        borderLeftColor: "#2563EB",
        iconBg: isDark ? "rgba(37, 99, 235, 0.18)" : "#EFF6FF",
        iconColor: isDark ? "#93C5FD" : "#2563EB",
        Icon: Clock,
        badgeBg: isDark ? "rgba(37, 99, 235, 0.25)" : "#EFF6FF",
        badgeBorder: isDark ? "rgba(59, 130, 246, 0.35)" : "#BFDBFE",
        badgeText: isDark ? "#93C5FD" : "#1D4ED8",
        badgeLabel: "INSPECTION DUE",
      };
    }

    if (t.includes("repair") || t.includes("damaged")) {
      return {
        cardBg: isDark ? "#1C1A18" : "#FFFBF7",
        borderColor: isDark ? "rgba(249, 115, 22, 0.22)" : "#FFEDD5",
        borderLeftColor: "#EA580C",
        iconBg: isDark ? "rgba(234, 88, 12, 0.18)" : "#FFEDD5",
        iconColor: isDark ? "#FDBA74" : "#EA580C",
        Icon: Wrench,
        badgeBg: isDark ? "rgba(234, 88, 12, 0.25)" : "#FFEDD5",
        badgeBorder: isDark ? "rgba(249, 115, 22, 0.35)" : "#FED7AA",
        badgeText: isDark ? "#FDBA74" : "#C2410C",
        badgeLabel: "DAMAGED",
      };
    }

    return {
      cardBg: isDark ? "#1E1E1E" : "#F8FAFC",
      borderColor: isDark ? "#333333" : "#E2E8F0",
      borderLeftColor: "#2563EB",
      iconBg: isDark ? "rgba(37, 99, 235, 0.18)" : "#EFF6FF",
      iconColor: isDark ? "#93C5FD" : "#2563EB",
      Icon: ShieldAlert,
      badgeBg: isDark ? "rgba(37, 99, 235, 0.25)" : "#EFF6FF",
      badgeBorder: isDark ? "rgba(59, 130, 246, 0.35)" : "#BFDBFE",
      badgeText: isDark ? "#93C5FD" : "#1D4ED8",
      badgeLabel: "ACTION REQUIRED",
    };
  };

  return (
    <View
      style={{
        backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: isDark ? "#2E2E33" : "#E2E8F0",
        padding: 13,
        marginBottom: 14,
        overflow: "hidden",
      }}
    >
      {/* Header with reduced, elegant soft accents */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, marginRight: 8 }}>
          {/* Squircle Icon with soft background instead of glaring solid red */}
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              backgroundColor: isDark ? "rgba(220, 38, 38, 0.2)" : "#FEE2E2",
              borderWidth: 1,
              borderColor: isDark ? "rgba(220, 38, 38, 0.35)" : "#FECACA",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ShieldAlert size={16} color={isDark ? "#F87171" : "#DC2626"} />
          </View>

          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: "800",
                  color: isDark ? "#FFFFFF" : "#0F172A",
                  letterSpacing: -0.2,
                }}
                numberOfLines={1}
              >
                Alerts & Action Required
              </Text>
              {activeAlerts.length > 0 && (
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: isDark ? "#EF4444" : "#DC2626",
                  }}
                />
              )}
            </View>
            <Text
              style={{
                fontSize: 10,
                color: isDark ? "#94A3B8" : "#64748B",
                marginTop: 1,
              }}
              numberOfLines={1}
            >
              Critical operational alerts (auto-cleared after 7 days)
            </Text>
          </View>
        </View>

        {/* Right Active Items Badge with soft pill styling */}
        {activeAlerts.length > 0 && (
          <View
            style={{
              backgroundColor: isDark ? "rgba(220, 38, 38, 0.2)" : "#FEE2E2",
              borderWidth: 1,
              borderColor: isDark ? "rgba(220, 38, 38, 0.35)" : "#FECACA",
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 3.5,
            }}
          >
            <AlertTriangle size={10} color={isDark ? "#F87171" : "#B91C1C"} />
            <Text style={{ fontSize: 9.5, fontWeight: "800", color: isDark ? "#FCA5A5" : "#991B1B" }}>
              {activeAlerts.length} Active Items
            </Text>
          </View>
        )}
      </View>

      {/* Filter Tabs Bar */}
      {activeAlerts.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            flexDirection: "row",
            gap: 6,
            paddingVertical: 4,
            marginBottom: 10,
          }}
        >
          {/* All Alerts */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setSelectedTab("all")}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 6,
              backgroundColor:
                selectedTab === "all"
                  ? isDark
                    ? "#FFFFFF"
                    : "#0F172A"
                  : isDark
                  ? "#262626"
                  : "#F1F5F9",
            }}
          >
            <Text
              style={{
                fontSize: 10.5,
                fontWeight: "700",
                color:
                  selectedTab === "all"
                    ? isDark
                      ? "#0F172A"
                      : "#FFFFFF"
                    : isDark
                    ? "#94A3B8"
                    : "#64748B",
              }}
            >
              All Alerts
            </Text>
            <View
              style={{
                backgroundColor:
                  selectedTab === "all"
                    ? isDark
                      ? "rgba(15, 23, 42, 0.2)"
                      : "rgba(255, 255, 255, 0.25)"
                    : isDark
                    ? "rgba(255, 255, 255, 0.1)"
                    : "rgba(0, 0, 0, 0.08)",
                paddingHorizontal: 4,
                paddingVertical: 1,
                borderRadius: 4,
              }}
            >
              <Text
                style={{
                  fontSize: 9,
                  fontWeight: "800",
                  color:
                    selectedTab === "all"
                      ? isDark
                        ? "#0F172A"
                        : "#FFFFFF"
                      : isDark
                      ? "#94A3B8"
                      : "#64748B",
                }}
              >
                {counts.all}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Missing (Toned down deep/soft red) */}
          {counts.missing > 0 && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setSelectedTab("missing")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 6,
                backgroundColor:
                  selectedTab === "missing"
                    ? isDark
                      ? "#991B1B"
                      : "#DC2626"
                    : isDark
                    ? "rgba(220, 38, 38, 0.15)"
                    : "#FEE2E2",
                borderWidth: 1,
                borderColor:
                  selectedTab === "missing"
                    ? isDark
                      ? "#B91C1C"
                      : "#B91C1C"
                    : isDark
                    ? "rgba(220, 38, 38, 0.3)"
                    : "#FECACA",
              }}
            >
              <HelpCircle
                size={11}
                color={selectedTab === "missing" ? "#FFFFFF" : isDark ? "#FCA5A5" : "#991B1B"}
              />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "700",
                  color: selectedTab === "missing" ? "#FFFFFF" : isDark ? "#FCA5A5" : "#991B1B",
                }}
              >
                Missing
              </Text>
              <View
                style={{
                  backgroundColor:
                    selectedTab === "missing"
                      ? "rgba(0,0,0,0.2)"
                      : isDark
                      ? "rgba(220, 38, 38, 0.3)"
                      : "#FECACA",
                  paddingHorizontal: 4,
                  paddingVertical: 1,
                  borderRadius: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 9,
                    fontWeight: "800",
                    color: selectedTab === "missing" ? "#FFFFFF" : isDark ? "#FCA5A5" : "#991B1B",
                  }}
                >
                  {counts.missing}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Expired */}
          {counts.expired > 0 && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setSelectedTab("expired")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 6,
                backgroundColor:
                  selectedTab === "expired"
                    ? isDark
                      ? "#B45309"
                      : "#D97706"
                    : isDark
                    ? "rgba(217, 119, 6, 0.15)"
                    : "#FEF3C7",
                borderWidth: 1,
                borderColor:
                  selectedTab === "expired"
                    ? isDark
                      ? "#D97706"
                      : "#D97706"
                    : isDark
                    ? "rgba(217, 119, 6, 0.3)"
                    : "#FDE68A",
              }}
            >
              <AlertTriangle
                size={11}
                color={selectedTab === "expired" ? "#FFFFFF" : isDark ? "#FCD34D" : "#92400E"}
              />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "700",
                  color: selectedTab === "expired" ? "#FFFFFF" : isDark ? "#FCD34D" : "#92400E",
                }}
              >
                Expired
              </Text>
              <View
                style={{
                  backgroundColor:
                    selectedTab === "expired"
                      ? "rgba(0,0,0,0.2)"
                      : isDark
                      ? "rgba(217, 119, 6, 0.25)"
                      : "#FDE68A",
                  paddingHorizontal: 4,
                  paddingVertical: 1,
                  borderRadius: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 9,
                    fontWeight: "800",
                    color: selectedTab === "expired" ? "#FFFFFF" : isDark ? "#FCD34D" : "#92400E",
                  }}
                >
                  {counts.expired}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Other Items */}
          {counts.other > 0 && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setSelectedTab("other")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 6,
                backgroundColor:
                  selectedTab === "other"
                    ? isDark
                      ? "#1D4ED8"
                      : "#2563EB"
                    : isDark
                    ? "rgba(37, 99, 235, 0.15)"
                    : "#EFF6FF",
                borderWidth: 1,
                borderColor:
                  selectedTab === "other"
                    ? isDark
                      ? "#2563EB"
                      : "#2563EB"
                    : isDark
                    ? "rgba(37, 99, 235, 0.3)"
                    : "#BFDBFE",
              }}
            >
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "700",
                  color: selectedTab === "other" ? "#FFFFFF" : isDark ? "#93C5FD" : "#1D4ED8",
                }}
              >
                Other Items
              </Text>
              <View
                style={{
                  backgroundColor:
                    selectedTab === "other"
                      ? "rgba(0,0,0,0.2)"
                      : isDark
                      ? "rgba(37, 99, 235, 0.25)"
                      : "#BFDBFE",
                  paddingHorizontal: 4,
                  paddingVertical: 1,
                  borderRadius: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 9,
                    fontWeight: "800",
                    color: selectedTab === "other" ? "#FFFFFF" : isDark ? "#93C5FD" : "#1D4ED8",
                  }}
                >
                  {counts.other}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Alerts Content List */}
      {filteredAlerts.length === 0 ? (
        <View style={{ alignItems: "center", paddingVertical: 20 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 6,
            }}
          >
            <Clock size={18} color="#10B981" />
          </View>
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: "700",
              color: isDark ? "#FFFFFF" : "#0F172A",
            }}
          >
            Zero Critical Alerts Pending
          </Text>
          <Text
            style={{
              fontSize: 10.5,
              color: isDark ? "#94A3B8" : "#64748B",
              marginTop: 2,
            }}
          >
            All inventory tools are active, inspected, and verified.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {displayAlerts.map((alert) => {
            const themeStyle = getAlertTheme(alert.type, alert.severity);
            const IconComp = themeStyle.Icon;
            const projectName =
              alert.project?.projectCode ||
              alert.project?.name ||
              (typeof alert.project === "string" ? alert.project : null);
            const storeName =
              alert.store?.name ||
              (typeof alert.store === "string" ? alert.store : null);
            const autoClearLabel = getAutoClearLabel(alert, now);

            return (
              <TouchableOpacity
                key={alert.id}
                activeOpacity={0.78}
                onPress={() => onAlertPress?.(alert)}
                style={{
                  backgroundColor: themeStyle.cardBg,
                  borderRadius: 12,
                  padding: 10,
                  borderWidth: 1,
                  borderColor: themeStyle.borderColor,
                  borderLeftWidth: 3.5,
                  borderLeftColor: themeStyle.borderLeftColor,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "flex-start", flex: 1, marginRight: 8 }}>
                  {/* Left Circular / Squircle Icon */}
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      backgroundColor: themeStyle.iconBg,
                      alignItems: "center",
                      justifyContent: "center",
                      marginRight: 9,
                      marginTop: 1,
                    }}
                  >
                    <IconComp size={14} color={themeStyle.iconColor} />
                  </View>

                  <View style={{ flex: 1 }}>
                    {/* Badge + Title + Code Badges */}
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 5,
                        marginBottom: 3,
                      }}
                    >
                      {/* Pill Badge */}
                      <View
                        style={{
                          backgroundColor: themeStyle.badgeBg,
                          borderWidth: themeStyle.badgeBorder ? 1 : 0,
                          borderColor: themeStyle.badgeBorder || "transparent",
                          paddingHorizontal: 6,
                          paddingVertical: 1.5,
                          borderRadius: 4,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 8.5,
                            fontWeight: "800",
                            color: themeStyle.badgeText,
                            letterSpacing: 0.3,
                          }}
                        >
                          {themeStyle.badgeLabel}
                        </Text>
                      </View>

                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: isDark ? "#FFFFFF" : "#0F172A",
                        }}
                        numberOfLines={1}
                      >
                        {alert.title}
                      </Text>

                      {alert.toolId && (
                        <View
                          style={{
                            backgroundColor: isDark ? "#262626" : "#FFFFFF",
                            borderWidth: 1,
                            borderColor: isDark ? "#333333" : "#E2E8F0",
                            paddingHorizontal: 5,
                            paddingVertical: 1,
                            borderRadius: 4,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 9.5,
                              fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
                              fontWeight: "700",
                              color: isDark ? "#E2E8F0" : "#1E293B",
                            }}
                          >
                            {alert.toolId}
                          </Text>
                        </View>
                      )}

                      {autoClearLabel && (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 2.5,
                            backgroundColor: isDark ? "#262626" : "#F1F5F9",
                            paddingHorizontal: 5,
                            paddingVertical: 1,
                            borderRadius: 4,
                            borderWidth: 1,
                            borderColor: isDark ? "#333333" : "#E2E8F0",
                          }}
                        >
                          <Clock size={8.5} color={isDark ? "#94A3B8" : "#64748B"} />
                          <Text
                            style={{
                              fontSize: 8.5,
                              fontWeight: "600",
                              color: isDark ? "#94A3B8" : "#64748B",
                            }}
                          >
                            {autoClearLabel}
                          </Text>
                        </View>
                      )}

                      {projectName && (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 2.5,
                            backgroundColor: isDark ? "rgba(37, 99, 235, 0.15)" : "#EFF6FF",
                            paddingHorizontal: 5,
                            paddingVertical: 1,
                            borderRadius: 4,
                          }}
                        >
                          <Building2 size={8.5} color="#2563EB" />
                          <Text
                            style={{
                              fontSize: 9,
                              fontWeight: "700",
                              color: isDark ? "#93C5FD" : "#2563EB",
                            }}
                          >
                            {projectName}
                          </Text>
                        </View>
                      )}

                      {storeName && (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 2.5,
                            backgroundColor: isDark ? "#262626" : "#F1F5F9",
                            paddingHorizontal: 5,
                            paddingVertical: 1,
                            borderRadius: 4,
                          }}
                        >
                          <Store size={8.5} color="#64748B" />
                          <Text
                            style={{
                              fontSize: 9,
                              fontWeight: "700",
                              color: isDark ? "#CBD5E1" : "#475569",
                            }}
                          >
                            {storeName}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Alert Message */}
                    <Text
                      style={{
                        fontSize: 10.5,
                        color: isDark ? "#94A3B8" : "#475569",
                        lineHeight: 14,
                      }}
                      numberOfLines={2}
                    >
                      {alert.message}
                    </Text>
                  </View>
                </View>

                {/* Right Action Chevron in Box */}
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    backgroundColor: isDark ? "#262626" : "#FFFFFF",
                    borderWidth: 1,
                    borderColor: isDark ? "#333333" : "#E2E8F0",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <ChevronRight size={13} color={themeStyle.iconColor} />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Expand/Collapse Toggle */}
      {filteredAlerts.length > 4 && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setExpanded(!expanded)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            marginTop: 10,
            paddingVertical: 3,
          }}
        >
          <Text
            style={{
              fontSize: 11,
              fontWeight: "700",
              color: "#2563EB",
            }}
          >
            {expanded ? "Show Less" : `View All (${filteredAlerts.length}) Alerts`}
          </Text>
          {expanded ? (
            <ChevronUp size={13} color="#2563EB" />
          ) : (
            <ChevronDown size={13} color="#2563EB" />
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

export default AlertsSection;
