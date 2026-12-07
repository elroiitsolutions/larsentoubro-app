import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import {
  FolderOpen,
  FileText,
  ChevronRight,
  Building2,
  ArrowRight,
  TrendingUp,
} from "lucide-react-native";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuthStore } from "@/features/auth/store/authStore";
import { projectService } from "@/features/projects/services/projectService";
import { challanService } from "@/features/challans/services/challanService";
import { hasPageAccess } from "@/utils/permissions";

export default function ProjectsHubScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme, isDark } = useAppTheme();

  const canViewChallans = Boolean(
    user?.role === "Admin" ||
      user?.role === "Vendor" ||
      hasPageAccess(user?.allowedPages, "/challans")
  );

  const [projectCount, setProjectCount] = useState<number>(0);
  const [challanCount, setChallanCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    try {
      const [projectsData, challansData] = await Promise.allSettled([
        projectService.getProjects(),
        canViewChallans ? challanService.getChallans() : Promise.resolve([]),
      ]);

      if (projectsData.status === "fulfilled" && Array.isArray(projectsData.value)) {
        setProjectCount(projectsData.value.length);
      }
      if (challansData.status === "fulfilled" && Array.isArray(challansData.value)) {
        setChallanCount(challansData.value.length);
      }
    } catch (e) {
      // fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  return (
    <ScreenWrapper
      title="Projects"
      subtitle="Select an option to continue"
      showBackButton={false}
      requiredPage="/projects"
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 90,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.primary]}
            tintColor={theme.primary}
          />
        }
      >

        {/* Section Title */}
        <Text
          style={[
            styles.sectionHeading,
            { color: isDark ? "#CBD5E1" : "#475569" },
          ]}
        >
          NAVIGATION OPTIONS
        </Text>

        {/* TWO OPTIONS */}
        <View style={styles.optionsList}>
          {/* OPTION 1: Projects Inventory */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push("/projects/list" as any)}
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
                {
                  backgroundColor: isDark ? "#312E81" : "#EEF2FF",
                },
              ]}
            >
              <FolderOpen size={26} color="#4F46E5" strokeWidth={2} />
            </View>

            <View style={styles.optionDetails}>
              <View style={styles.optionHeaderRow}>
                <Text
                  style={[
                    styles.optionTitle,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  Projects Inventory
                </Text>
                <View
                  style={[
                    styles.countPill,
                    { backgroundColor: isDark ? "#312E81" : "#EEF2FF" },
                  ]}
                >
                  <Text style={[styles.countPillText, { color: "#4F46E5" }]}>
                    {projectCount} Active
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.optionDesc,
                  { color: isDark ? "#94A3B8" : "#64748B" },
                ]}
              >
                View active infrastructure projects, tool cribs, and store locations.
              </Text>

              <View style={styles.actionPromptRow}>
                <Text style={styles.actionPromptText}>Explore Projects</Text>
                <ArrowRight size={13} color="#4F46E5" />
              </View>
            </View>

            <ChevronRight
              size={20}
              color={isDark ? "#52525B" : "#94A3B8"}
              style={{ marginLeft: 6 }}
            />
          </TouchableOpacity>

          {/* OPTION 2: Challan History */}
          {canViewChallans && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push("/challans" as any)}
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
                {
                  backgroundColor: isDark ? "#064E3B" : "#ECFDF5",
                },
              ]}
            >
              <FileText size={26} color="#16A34A" strokeWidth={2} />
            </View>

            <View style={styles.optionDetails}>
              <View style={styles.optionHeaderRow}>
                <Text
                  style={[
                    styles.optionTitle,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  Challan History
                </Text>
                <View
                  style={[
                    styles.countPill,
                    { backgroundColor: isDark ? "#064E3B" : "#ECFDF5" },
                  ]}
                >
                  <Text style={[styles.countPillText, { color: "#16A34A" }]}>
                    {challanCount} Records
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.optionDesc,
                  { color: isDark ? "#94A3B8" : "#64748B" },
                ]}
              >
                Delivery & return gate pass history, movement timeline, and transfer audit logs.
              </Text>

              <View style={styles.actionPromptRow}>
                <Text style={[styles.actionPromptText, { color: "#16A34A" }]}>
                  View Challan Logs
                </Text>
                <ArrowRight size={13} color="#16A34A" />
              </View>
            </View>

            <ChevronRight
              size={20}
              color={isDark ? "#52525B" : "#94A3B8"}
              style={{ marginLeft: 6 }}
            />
          </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
    gap: 12,
  },
  bannerIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  bannerSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  optionsList: {
    gap: 14,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
      default: {
        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)",
      },
    }),
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  optionDetails: {
    flex: 1,
  },
  optionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  countPillText: {
    fontSize: 10.5,
    fontWeight: "700",
  },
  optionDesc: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  actionPromptRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
  },
  actionPromptText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#4F46E5",
  },
});
