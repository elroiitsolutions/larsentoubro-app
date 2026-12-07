import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform } from "react-native";
import { useRouter } from "expo-router";
import { LucideIcon } from "lucide-react-native";
import { useAppTheme } from "@/context/ThemeContext";

export interface TopTabItem {
  key: string;
  label: string;
  route: string;
  icon: LucideIcon;
  isActive: boolean;
  count?: number;
}

interface TopNavigationTabsProps {
  tabs: TopTabItem[];
}

export const TopNavigationTabs: React.FC<TopNavigationTabsProps> = ({ tabs }) => {
  const router = useRouter();
  const { isDark } = useAppTheme();

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: isDark ? "#18181B" : "#FFFFFF",
          borderBottomColor: isDark ? "#27272A" : "#F1F5F9",
        },
      ]}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: isDark ? "#27272A" : "#F1F5F9",
            borderColor: isDark ? "#3F3F46" : "#E2E8F0",
          },
        ]}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.isActive;

          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.75}
              onPress={() => {
                if (!active) {
                  router.push(tab.route as any);
                }
              }}
              style={[
                styles.tab,
                active && {
                  backgroundColor: isDark ? "#09090B" : "#FFFFFF",
                  ...Platform.select({
                    ios: {
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 1.5 },
                      shadowOpacity: 0.1,
                      shadowRadius: 3,
                    },
                    android: {
                      elevation: 2,
                    },
                    default: {
                      boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
                    },
                  }),
                },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
            >
              <Icon
                size={16}
                color={
                  active
                    ? "#4F46E5"
                    : isDark
                    ? "#A1A1AA"
                    : "#64748B"
                }
                strokeWidth={active ? 2.4 : 1.8}
              />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: active
                      ? isDark
                        ? "#FFFFFF"
                        : "#0F172A"
                      : isDark
                      ? "#A1A1AA"
                      : "#64748B",
                    fontWeight: active ? "700" : "500",
                  },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>

              {typeof tab.count === "number" && tab.count > 0 && (
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: active
                        ? "#EEF2FF"
                        : isDark
                        ? "#3F3F46"
                        : "#E2E8F0",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      { color: active ? "#4F46E5" : isDark ? "#D4D4D8" : "#475569" },
                    ]}
                  >
                    {tab.count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  container: {
    flexDirection: "row",
    padding: 3.5,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
    gap: 6,
  },
  tabLabel: {
    fontSize: 12.5,
    letterSpacing: -0.2,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 10,
    marginLeft: 2,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: "700",
  },
});
