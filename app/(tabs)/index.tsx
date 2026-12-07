import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import {
  LayoutDashboard,
} from "lucide-react-native";
import { useSidebarStore } from "@/store/sidebarStore";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuthStore } from "@/features/auth/store/authStore";
import { dashboardService } from "@/features/dashboard/services/dashboardService";
import {
  ExecutiveDashboardData,
  AlertItem,
} from "@/features/dashboard/types";
import { SummaryCards } from "@/features/dashboard/components/SummaryCards";
import { AlertsSection } from "@/features/dashboard/components/AlertsSection";
import { ActivityFeed } from "@/features/dashboard/components/ActivityFeed";
import { ToolLifeExtensionModal } from "@/features/dashboard/components/ToolLifeExtensionModal";
import { Loader } from "@/components/ui/Loader";
import { ErrorState } from "@/components/ui/ErrorState";
import { LNT_LOGO_BASE64 } from "@/assets/logoBase64";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { hasPageAccess } from "@/utils/permissions";

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme, isDark } = useAppTheme();
  const { openSidebar } = useSidebarStore();
  const [data, setData] = useState<ExecutiveDashboardData | null>(
    () => dashboardService.getCachedStats()
  );
  const [loading, setLoading] = useState<boolean>(
    () => !dashboardService.getCachedStats()
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Life Extension Modal State
  const [extensionModalVisible, setExtensionModalVisible] = useState(false);
  const [selectedToolId, setSelectedToolId] = useState<string>("T-001");

  const loadDashboard = useCallback(async (isBackground = false, bypassCache = false) => {
    if (!isBackground && !dashboardService.getCachedStats()) {
      setLoading(true);
    }
    try {
      setError(null);
      const res = await dashboardService.getDashboardStats({}, bypassCache);
      setData(res);
    } catch (err: any) {
      if (!dashboardService.getCachedStats()) {
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load dashboard metrics. Check server connection."
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const cached = dashboardService.getCachedStats();
    if (cached) {
      setData(cached);
      setLoading(false);
      // Silent background revalidation
      loadDashboard(true, false);
    } else {
      loadDashboard(false, false);
    }
  }, [loadDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard(true, true);
  };

  const handleAlertPress = (alert: AlertItem) => {
    if (
      alert.type.includes("Inspection") ||
      alert.type.includes("Expired") ||
      alert.title.toLowerCase().includes("inspection")
    ) {
      setSelectedToolId(alert.toolId || "T-001");
      setExtensionModalVisible(true);
    }
  };

  const formattedDate = new Date().toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const isDashboardRestricted = Boolean(
    user &&
      user.role !== "Admin" &&
      user.role !== "Vendor" &&
      !hasPageAccess(user.allowedPages, "/dashboard")
  );

  if (isDashboardRestricted) {
    return (
      <ScreenWrapper
        title="Dashboard"
        subtitle="Executive Overview"
        showBackButton={false}
        requiredPage="/dashboard"
      />
    );
  }

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: theme.bg }}
    >
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Top App Navigation Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 14,
          paddingVertical: 10,
          backgroundColor: theme.headerBg,
          borderBottomWidth: 1,
          borderColor: theme.border,
          ...Platform.select({
            web: { boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.05)" },
            default: { elevation: 1 },
          }),
        }}
      >
        {/* Left: Enterprise Branding */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                backgroundColor: "#FFFFFF",
                alignItems: "center",
                justifyContent: "center",
                padding: 3,
                borderWidth: 1,
                borderColor: isDark ? "#334155" : "#E2E8F0",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.08,
                shadowRadius: 2,
                elevation: 2,
              }}
            >
              <Image
                source={{ uri: LNT_LOGO_BASE64 }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "800",
                  color: theme.text,
                  letterSpacing: -0.3,
                  lineHeight: 18,
                }}
              >
                L&T Enterprise
              </Text>
              <Text
                style={{
                  fontSize: 10.5,
                  color: theme.textSecondary,
                  fontWeight: "500",
                  maxWidth: 160,
                }}
                numberOfLines={1}
              >
                {user?.name || "Asset Manager"} • {user?.role || "Admin"}
              </Text>
            </View>
          </View>
        </View>

        {/* Right Actions: Notification Bell */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <NotificationBell />
        </View>
      </View>

      {/* Main Content Body */}
      {loading ? (
        <Loader fullScreen message="Loading executive dashboard..." />
      ) : error ? (
        <ErrorState
          title="Dashboard Unavailable"
          message={error}
          onRetry={() => {
            setLoading(true);
            loadDashboard();
          }}
        />
      ) : data ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 96 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#4F46E5"]}
              tintColor="#4F46E5"
            />
          }
        >
          {/* Executive Command Center Hero Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 10,
              marginBottom: 8,
              borderBottomWidth: 1,
              borderColor: isDark ? "#2E2E33" : "#E2E8F0",
            }}
          >
            {/* Title & Tag */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  backgroundColor: "#4F46E5",
                  alignItems: "center",
                  justifyContent: "center",
                  shadowColor: "#4F46E5",
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.3,
                  shadowRadius: 2,
                  elevation: 2,
                }}
              >
                <LayoutDashboard size={16} color="#FFFFFF" />
              </View>

              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: "800",
                      color: isDark ? "#FFFFFF" : "#0F172A",
                      letterSpacing: -0.2,
                    }}
                    numberOfLines={1}
                  >
                    Equipment Management Center
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* 6 Equipment Metrics Count Cards (Non-clickable static overview) */}
          <SummaryCards data={data.summaryCards} />

          {/* Action Required Alerts */}
          <AlertsSection alerts={data.alerts} onAlertPress={handleAlertPress} />

          {/* Real-Time Activity Audit Feed */}
          <ActivityFeed activities={data.recentActivity} />
        </ScrollView>
      ) : null}

      {/* Tool Life Extension Modal */}
      <ToolLifeExtensionModal
        visible={extensionModalVisible}
        onClose={() => setExtensionModalVisible(false)}
        toolId={selectedToolId}
        onSuccess={() => loadDashboard()}
      />
    </SafeAreaView>
  );
}
