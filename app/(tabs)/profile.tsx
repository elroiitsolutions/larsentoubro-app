import React, { useState } from "react";
import {
  View,
  Text,
  RefreshControl,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import {
  Building2,
  Settings2,
  Users,
  BarChart3,
  LogOut,
  ChevronRight,
  ArrowRight,
} from "lucide-react-native";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useAppTheme } from "@/context/ThemeContext";
import { hasPageAccess } from "@/utils/permissions";

export default function ProfileHubScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { isDark } = useAppTheme();

  const [refreshing, setRefreshing] = useState(false);

  const isAdmin = user?.role === "Admin";
  const canManageSubusers = Boolean(
    isAdmin ||
      (user as any)?.canCreateUser ||
      hasPageAccess(user?.allowedPages, "/users")
  );
  const userAllowedPages = Array.isArray(user?.allowedPages) ? user.allowedPages : [];

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 400);
  };

  const handleLogout = () => {
    Alert.alert(
      "Log Out",
      "Are you sure you want to log out of L&T Portal?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/(auth)/login");
          },
        },
      ]
    );
  };

  return (
    <ScreenWrapper
      title="Profile"
      subtitle="Account & Enterprise Options"
      showBackButton={false}
      showThemeToggle={true}
      scrollable={true}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={["#4F46E5"]}
          tintColor="#4F46E5"
        />
      }
    >
      <View style={styles.container}>
        <Text
          style={[
            styles.sectionHeading,
            { color: isDark ? "#CBD5E1" : "#475569" },
          ]}
        >
          NAVIGATION OPTIONS
        </Text>

        <View style={styles.optionsList}>
          {/* OPTION 1: Profile Management */}
          {(isAdmin || hasPageAccess(userAllowedPages, "/profiles")) && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/profiles" as any)}
              style={[
                styles.optionCard,
                {
                  backgroundColor: isDark ? "#18181B" : "#FFFFFF",
                  borderColor: isDark ? "#27272A" : "#E2E8F0",
                },
              ]}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: isDark ? "#1E3A8A" : "#EFF6FF" },
                ]}
              >
                <Building2 size={24} color="#2563EB" strokeWidth={2} />
              </View>

              <View style={styles.optionDetails}>
                <Text
                  style={[
                    styles.optionTitle,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  Profile Management
                </Text>
                <Text
                  style={[
                    styles.optionDesc,
                    { color: isDark ? "#94A3B8" : "#64748B" },
                  ]}
                >
                  Suppliers, Subcontractors & Scrap Dealers directory.
                </Text>
                <View style={styles.actionPromptRow}>
                  <Text style={[styles.actionPromptText, { color: "#2563EB" }]}>
                    Open Directory
                  </Text>
                  <ArrowRight size={13} color="#2563EB" />
                </View>
              </View>

              <ChevronRight
                size={20}
                color={isDark ? "#52525B" : "#94A3B8"}
                style={{ marginLeft: 6 }}
              />
            </TouchableOpacity>
          )}

          {/* OPTION 2: Users & Team Access */}
          {canManageSubusers && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/users" as any)}
              style={[
                styles.optionCard,
                {
                  backgroundColor: isDark ? "#18181B" : "#FFFFFF",
                  borderColor: isDark ? "#27272A" : "#E2E8F0",
                },
              ]}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: isDark ? "#4C1D95" : "#FAF5FF" },
                ]}
              >
                <Users size={24} color="#9333EA" strokeWidth={2} />
              </View>

              <View style={styles.optionDetails}>
                <Text
                  style={[
                    styles.optionTitle,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  {isAdmin ? "User Management" : "Subusers"}
                </Text>
                <Text
                  style={[
                    styles.optionDesc,
                    { color: isDark ? "#94A3B8" : "#64748B" },
                  ]}
                >
                  Account credentials, team delegation & access permissions.
                </Text>
                <View style={styles.actionPromptRow}>
                  <Text style={[styles.actionPromptText, { color: "#9333EA" }]}>
                    Manage Accounts
                  </Text>
                  <ArrowRight size={13} color="#9333EA" />
                </View>
              </View>

              <ChevronRight
                size={20}
                color={isDark ? "#52525B" : "#94A3B8"}
                style={{ marginLeft: 6 }}
              />
            </TouchableOpacity>
          )}

          {/* OPTION 3: Reports & Audit */}
          {(isAdmin || hasPageAccess(userAllowedPages, "/reports")) && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/settings/reports" as any)}
              style={[
                styles.optionCard,
                {
                  backgroundColor: isDark ? "#18181B" : "#FFFFFF",
                  borderColor: isDark ? "#27272A" : "#E2E8F0",
                },
              ]}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: isDark ? "#134E4A" : "#F0FDFA" },
                ]}
              >
                <BarChart3 size={24} color="#0D9488" strokeWidth={2} />
              </View>

              <View style={styles.optionDetails}>
                <Text
                  style={[
                    styles.optionTitle,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  Reports & Audit
                </Text>
                <Text
                  style={[
                    styles.optionDesc,
                    { color: isDark ? "#94A3B8" : "#64748B" },
                  ]}
                >
                  Operational reports, inventory analytics & audit registers.
                </Text>
                <View style={styles.actionPromptRow}>
                  <Text style={[styles.actionPromptText, { color: "#0D9488" }]}>
                    View Reports
                  </Text>
                  <ArrowRight size={13} color="#0D9488" />
                </View>
              </View>

              <ChevronRight
                size={20}
                color={isDark ? "#52525B" : "#94A3B8"}
                style={{ marginLeft: 6 }}
              />
            </TouchableOpacity>
          )}

          {/* OPTION 4: Settings */}
          {(isAdmin || hasPageAccess(userAllowedPages, "/settings")) && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/settings" as any)}
              style={[
                styles.optionCard,
                {
                  backgroundColor: isDark ? "#18181B" : "#FFFFFF",
                  borderColor: isDark ? "#27272A" : "#E2E8F0",
                },
              ]}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: isDark ? "#27272A" : "#F1F5F9" },
                ]}
              >
                <Settings2 size={24} color="#475569" strokeWidth={2} />
              </View>

              <View style={styles.optionDetails}>
                <Text
                  style={[
                    styles.optionTitle,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  System Settings
                </Text>
                <Text
                  style={[
                    styles.optionDesc,
                    { color: isDark ? "#94A3B8" : "#64748B" },
                  ]}
                >
                  Configuration preferences, forms & report layouts.
                </Text>
                <View style={styles.actionPromptRow}>
                  <Text style={[styles.actionPromptText, { color: "#475569" }]}>
                    Configure Settings
                  </Text>
                  <ArrowRight size={13} color="#475569" />
                </View>
              </View>

              <ChevronRight
                size={20}
                color={isDark ? "#52525B" : "#94A3B8"}
                style={{ marginLeft: 6 }}
              />
            </TouchableOpacity>
          )}

          {/* OPTION 5: Log Out */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleLogout}
            style={[
              styles.optionCard,
              {
                backgroundColor: isDark ? "#450A0A" : "#FEF2F2",
                borderColor: isDark ? "#7F1D1D" : "#FECACA",
              },
            ]}
          >
            <View
              style={[
                styles.iconContainer,
                { backgroundColor: isDark ? "#7F1D1D" : "#FEE2E2" },
              ]}
            >
              <LogOut size={24} color="#DC2626" strokeWidth={2} />
            </View>

            <View style={styles.optionDetails}>
              <Text style={[styles.optionTitle, { color: "#DC2626" }]}>
                Log Out
              </Text>
              <Text
                style={[
                  styles.optionDesc,
                  { color: isDark ? "#FCA5A5" : "#991B1B" },
                ]}
              >
                Sign out of this device session.
              </Text>
              <View style={styles.actionPromptRow}>
                <Text style={[styles.actionPromptText, { color: "#DC2626" }]}>
                  Sign Out Session
                </Text>
                <ArrowRight size={13} color="#DC2626" />
              </View>
            </View>

            <ChevronRight
              size={20}
              color={isDark ? "#F87171" : "#F87171"}
              style={{ marginLeft: 6 }}
            />
          </TouchableOpacity>
        </View>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  optionsList: {
    gap: 12,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
      default: {
        boxShadow: "0 2px 6px rgba(0, 0, 0, 0.04)",
      },
    }),
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  optionDetails: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  optionDesc: {
    fontSize: 11.5,
    lineHeight: 15,
    marginTop: 2,
  },
  actionPromptRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  actionPromptText: {
    fontSize: 11,
    fontWeight: "700",
  },
});
