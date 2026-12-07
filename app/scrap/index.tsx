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
  Archive,
  Trash2,
  ChevronRight,
  ArrowRight,
  ShieldAlert,
  Recycle,
} from "lucide-react-native";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuthStore } from "@/features/auth/store/authStore";
import { toolService } from "@/features/tools/services/toolService";
import { hasPageAccess } from "@/utils/permissions";

export default function ScrapHubScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme, isDark } = useAppTheme();

  const [scrapCount, setScrapCount] = useState<number>(0);
  const [trashCount, setTrashCount] = useState<number>(0);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const isAdmin = user?.role === "Admin";
  const canViewTrash = Boolean(isAdmin || hasPageAccess(user?.allowedPages, "/trash"));

  const loadData = useCallback(async () => {
    try {
      const [scrapRes, trashRes] = await Promise.allSettled([
        toolService.getScrappedTools({ limit: 1 }),
        canViewTrash ? toolService.getDeletedTools({ limit: 1 }) : Promise.resolve(null),
      ]);

      if (scrapRes.status === "fulfilled" && scrapRes.value) {
        setScrapCount(scrapRes.value.counts?.all || scrapRes.value.total || (Array.isArray(scrapRes.value.data) ? scrapRes.value.data.length : 0));
      }
      if (trashRes.status === "fulfilled" && trashRes.value) {
        setTrashCount(trashRes.value.total || (Array.isArray(trashRes.value.data) ? trashRes.value.data.length : 0));
      }
    } catch (e) {
      // fallback
    } finally {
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
      title="Scrap"
      subtitle="Select an option to continue"
      showBackButton={false}
      requiredPage="/scrap"
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: isDark ? "#121212" : "#F8FAFC" }}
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

        {/* Section Heading */}
        <Text
          style={[
            styles.sectionHeading,
            { color: isDark ? "#CBD5E1" : "#475569" },
          ]}
        >
          NAVIGATION OPTIONS
        </Text>

        {/* OPTIONS LIST */}
        <View style={styles.optionsList}>
          {/* OPTION 1: Scrap Register */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push("/scrap/list" as any)}
            style={[
              styles.optionCard,
              {
                backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                borderColor: isDark ? "#2E2E33" : "#E2E8F0",
              },
            ]}
          >
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isDark ? "rgba(234, 88, 12, 0.16)" : "#FFF7ED",
                  borderWidth: 1,
                  borderColor: isDark ? "rgba(234, 88, 12, 0.3)" : "#FED7AA",
                },
              ]}
            >
              <Recycle size={20} color="#EA580C" strokeWidth={2} />
            </View>

            <View style={styles.optionDetails}>
              <View style={styles.optionHeaderRow}>
                <Text
                  style={[
                    styles.optionTitle,
                    { color: isDark ? "#FFFFFF" : "#0F172A" },
                  ]}
                >
                  Scrap Register
                </Text>
                <View
                  style={[
                    styles.countPill,
                    {
                      backgroundColor: isDark ? "rgba(234, 88, 12, 0.2)" : "#FFF7ED",
                      borderWidth: 1,
                      borderColor: isDark ? "rgba(234, 88, 12, 0.35)" : "#FED7AA",
                    },
                  ]}
                >
                  <Text style={[styles.countPillText, { color: "#EA580C" }]}>
                    {scrapCount} Items
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.optionDesc,
                  { color: isDark ? "#94A3B8" : "#64748B" },
                ]}
              >
                Condemned & decommissioned tools awaiting salvage manifest or dealer disposal.
              </Text>

              <View style={styles.actionPromptRow}>
                <Text style={[styles.actionPromptText, { color: "#EA580C" }]}>
                  View Scrap Register
                </Text>
                <ArrowRight size={13} color="#EA580C" />
              </View>
            </View>

            <ChevronRight
              size={20}
              color={isDark ? "#52525B" : "#94A3B8"}
              style={{ marginLeft: 6 }}
            />
          </TouchableOpacity>

          {/* OPTION 2: Trash / Deleted Tools */}
          {canViewTrash && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/trash" as any)}
              style={[
                styles.optionCard,
                {
                  backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                  borderColor: isDark ? "#2E2E33" : "#E2E8F0",
                },
              ]}
            >
              <View
                style={[
                  styles.iconContainer,
                  {
                    backgroundColor: isDark ? "rgba(239, 68, 68, 0.16)" : "#FEF2F2",
                    borderWidth: 1,
                    borderColor: isDark ? "rgba(239, 68, 68, 0.3)" : "#FECDD3",
                  },
                ]}
              >
                <Trash2 size={20} color="#DC2626" strokeWidth={2} />
              </View>

              <View style={styles.optionDetails}>
                <View style={styles.optionHeaderRow}>
                  <Text
                    style={[
                      styles.optionTitle,
                      { color: isDark ? "#FFFFFF" : "#0F172A" },
                    ]}
                  >
                    Trash / Deleted Tools
                  </Text>
                  <View
                    style={[
                      styles.countPill,
                      {
                        backgroundColor: isDark ? "rgba(239, 68, 68, 0.2)" : "#FEF2F2",
                        borderWidth: 1,
                        borderColor: isDark ? "rgba(239, 68, 68, 0.35)" : "#FECACA",
                      },
                    ]}
                  >
                    <Text style={[styles.countPillText, { color: "#DC2626" }]}>
                      {trashCount} Records
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.optionDesc,
                    { color: isDark ? "#94A3B8" : "#64748B" },
                  ]}
                >
                  Soft-deleted equipment archives, audit history & recovery restoration.
                </Text>

                <View style={styles.actionPromptRow}>
                  <Text style={[styles.actionPromptText, { color: "#DC2626" }]}>
                    Open Trash Archive
                  </Text>
                  <ArrowRight size={13} color="#DC2626" />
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
    backgroundColor: "#FFF7ED",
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
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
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
  },
});
