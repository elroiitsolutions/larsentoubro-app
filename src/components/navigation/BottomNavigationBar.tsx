import React, { useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, usePathname } from "expo-router";
import {
  Home,
  Folder,
  QrCode,
  Archive,
  User,
} from "lucide-react-native";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuthStore } from "@/features/auth/store/authStore";

export const BottomNavigationBar: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { isDark } = useAppTheme();
  const { isAuthenticated } = useAuthStore();

  // Active state detection
  const isHomeActive = useMemo(() => {
    return pathname === "/(tabs)" || pathname === "/" || pathname === "/(tabs)/index";
  }, [pathname]);

  const isProjectsActive = useMemo(() => {
    return (
      pathname.startsWith("/(tabs)/projects") ||
      pathname.startsWith("/projects") ||
      pathname.startsWith("/challans")
    );
  }, [pathname]);

  const isScannerActive = useMemo(() => {
    return pathname.startsWith("/scanner");
  }, [pathname]);

  const isScrapActive = useMemo(() => {
    return pathname.startsWith("/scrap") || pathname.startsWith("/trash");
  }, [pathname]);

  const isProfileActive = useMemo(() => {
    return (
      pathname.startsWith("/(tabs)/profile") ||
      pathname.startsWith("/profiles") ||
      pathname.startsWith("/users") ||
      pathname.startsWith("/(tabs)/settings") ||
      pathname.startsWith("/settings")
    );
  }, [pathname]);

  // Don't show bottom navigation for unauthenticated users or on auth pages
  if (
    !isAuthenticated ||
    pathname.includes("(auth)") ||
    pathname.includes("login") ||
    pathname.includes("forgot-password")
  ) {
    return null;
  }

  // Brand colors
  const activeColor = isDark ? "#818CF8" : "#4F46E5";
  const inactiveColor = isDark ? "#94A3B8" : "#64748B";
  const barBg = isDark ? "#0F172A" : "#FFFFFF";
  const borderColor = isDark ? "#1E293B" : "#F1F5F9";

  // Navigation handlers (guard active route & use navigate to prevent stacking duplicates)
  const handleHomePress = () => {
    if (isHomeActive) return;
    router.navigate("/(tabs)" as any);
  };

  const handleProjectsPress = () => {
    if (pathname === "/projects" || pathname === "/(tabs)/projects") return;
    router.navigate("/(tabs)/projects" as any);
  };

  const handleScannerPress = () => {
    if (pathname === "/scanner") return;
    router.navigate("/scanner" as any);
  };

  const handleScrapPress = () => {
    if (pathname === "/scrap") return;
    router.navigate("/scrap" as any);
  };

  const handleProfilePress = () => {
    if (pathname === "/profile" || pathname === "/(tabs)/profile") return;
    router.navigate("/(tabs)/profile" as any);
  };

  const safeBottom = Math.max(insets.bottom, Platform.OS === "ios" ? 18 : 8);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: barBg,
          borderTopColor: borderColor,
          paddingBottom: safeBottom,
        },
      ]}
    >
      {/* 1. Home */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleHomePress}
        style={styles.navButton}
        accessibilityRole="button"
        accessibilityLabel="Home Dashboard"
      >
        <Home
          size={22}
          color={isHomeActive ? activeColor : inactiveColor}
          strokeWidth={isHomeActive ? 2.4 : 1.8}
        />
        <Text
          style={[
            styles.navLabel,
            {
              color: isHomeActive ? activeColor : inactiveColor,
              fontWeight: isHomeActive ? "700" : "500",
            },
          ]}
          numberOfLines={1}
        >
          Home
        </Text>
      </TouchableOpacity>

      {/* 2. Projects */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleProjectsPress}
        style={styles.navButton}
        accessibilityRole="button"
        accessibilityLabel="Projects & Challans"
      >
        <Folder
          size={22}
          color={isProjectsActive ? activeColor : inactiveColor}
          strokeWidth={isProjectsActive ? 2.4 : 1.8}
        />
        <Text
          style={[
            styles.navLabel,
            {
              color: isProjectsActive ? activeColor : inactiveColor,
              fontWeight: isProjectsActive ? "700" : "500",
            },
          ]}
          numberOfLines={1}
        >
          Projects
        </Text>
      </TouchableOpacity>

      {/* 3. Scanner (Center Elevated Circular Button) */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleScannerPress}
        style={styles.scannerWrapper}
        accessibilityRole="button"
        accessibilityLabel="QR Scanner"
      >
        <View
          style={[
            styles.scannerCircle,
            {
              backgroundColor: "#4F46E5",
            },
          ]}
        >
          <QrCode size={24} color="#FFFFFF" strokeWidth={2.2} />
        </View>
        <Text
          style={[
            styles.navLabel,
            {
              color: isScannerActive ? activeColor : inactiveColor,
              fontWeight: isScannerActive ? "700" : "600",
              marginTop: 2,
            },
          ]}
          numberOfLines={1}
        >
          Scanner
        </Text>
      </TouchableOpacity>

      {/* 4. Scrap */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleScrapPress}
        style={styles.navButton}
        accessibilityRole="button"
        accessibilityLabel="Scrap & Trash"
      >
        <Archive
          size={22}
          color={isScrapActive ? activeColor : inactiveColor}
          strokeWidth={isScrapActive ? 2.4 : 1.8}
        />
        <Text
          style={[
            styles.navLabel,
            {
              color: isScrapActive ? activeColor : inactiveColor,
              fontWeight: isScrapActive ? "700" : "500",
            },
          ]}
          numberOfLines={1}
        >
          Scrap
        </Text>
      </TouchableOpacity>

      {/* 5. Profile */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleProfilePress}
        style={styles.navButton}
        accessibilityRole="button"
        accessibilityLabel="Profile & Settings"
      >
        <User
          size={22}
          color={isProfileActive ? activeColor : inactiveColor}
          strokeWidth={isProfileActive ? 2.4 : 1.8}
        />
        <Text
          style={[
            styles.navLabel,
            {
              color: isProfileActive ? activeColor : inactiveColor,
              fontWeight: isProfileActive ? "700" : "500",
            },
          ]}
          numberOfLines={1}
        >
          Profile
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1,
    paddingTop: 8,
    zIndex: 999,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
      },
      android: {
        elevation: 12,
      },
      default: {
        boxShadow: "0 -2px 10px rgba(0, 0, 0, 0.05)",
      },
    }),
  },
  navButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
    minHeight: 48,
  },
  navLabel: {
    fontSize: 11,
    marginTop: 3,
    letterSpacing: -0.2,
  },
  scannerWrapper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -18,
    minHeight: 56,
  },
  scannerCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#4F46E5",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.38,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
      default: {
        boxShadow: "0 4px 12px rgba(79, 70, 229, 0.4)",
      },
    }),
  },
});
