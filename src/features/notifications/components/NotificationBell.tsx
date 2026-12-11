import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  FlatList,
  ActivityIndicator,
  Animated,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  Bell,
  X,
  RotateCw,
  Wrench,
  Clock,
  AlertTriangle,
  ShieldAlert,
  ChevronRight,
  CheckCircle2,
  CheckCheck,
  Trash2,
  FolderGit2,
  MapPin,
  Calendar,
} from "lucide-react-native";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuthStore } from "@/features/auth/store/authStore";
import { toolService } from "@/features/tools/services/toolService";
import { guestUserService } from "@/features/users/services/guestUserService";
import { secureStorage } from "@/services/storage";
import { STORAGE_KEYS } from "@/constants/storageKeys";
import { toast } from "@/components/ui/Toast";
import {
  ExpiringToolNotificationRecord,
  GuestNotificationRecord,
  NotificationTab,
  ToolSubFilter,
} from "../types";

interface NotificationBellProps {
  buttonStyle?: any;
  iconSize?: number;
}

// Unified item type for virtualized FlatList
type NotificationListItem =
  | { id: string; itemType: "guest_section_header"; title: string; count: number }
  | { id: string; itemType: "guest"; data: GuestNotificationRecord }
  | { id: string; itemType: "tool_section_header"; title: string; count: number }
  | { id: string; itemType: "tool"; data: ExpiringToolNotificationRecord };

/* ─── Memoized Tool Card Component ─── */
const ToolCard = React.memo(
  ({
    tool,
    isDark,
    theme,
    onViewInStore,
  }: {
    tool: ExpiringToolNotificationRecord;
    isDark: boolean;
    theme: any;
    onViewInStore: (tool: ExpiringToolNotificationRecord) => void;
  }) => {
    const isExpired = Boolean(tool.isExpired);
    const daysOverdue = tool.daysOverdue ?? 0;
    const daysRemaining = tool.daysRemaining ?? 0;
    const projName = tool.project?.name || tool.project?.projectCode || "Enterprise Fleet";
    const storeName = tool.store?.name || tool.currentSite?.name || "Main Yard";
    const validityText = tool.validityPeriod || "1 Year";
    const dueDateFormatted = tool.nextInspectionDueDate
      ? new Date(tool.nextInspectionDueDate).toLocaleDateString("en-IN", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Pending Inspection";

    const badgeBg = isExpired
      ? isDark
        ? "rgba(239, 68, 68, 0.18)"
        : "#FEE2E2"
      : isDark
      ? "rgba(245, 158, 11, 0.18)"
      : "#FEF3C7";
    const badgeBorder = isExpired
      ? isDark
        ? "rgba(239, 68, 68, 0.35)"
        : "#FECACA"
      : isDark
      ? "rgba(245, 158, 11, 0.35)"
      : "#FDE68A";
    const badgeText = isExpired
      ? isDark
        ? "#F87171"
        : "#DC2626"
      : isDark
      ? "#FBBF24"
      : "#B45309";

    return (
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => onViewInStore(tool)}
        style={{
          backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
          borderRadius: 18,
          borderWidth: 1,
          borderColor: isDark ? "#2E2E33" : "#E2E8F0",
          padding: 16,
          marginBottom: 12,
          ...Platform.select({
            ios: {
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: isDark ? 0 : 0.05,
              shadowRadius: 8,
            },
            android: {
              elevation: 2,
            },
            default: {
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)",
            },
          }),
        }}
      >
        {/* Header Row: 44x44 Squircle Icon, Title & ID Pill, Status Badge */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            marginBottom: 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 8 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: isDark ? "rgba(99, 102, 241, 0.16)" : "#EEF2FF",
                borderWidth: 1,
                borderColor: isDark ? "rgba(99, 102, 241, 0.3)" : "#DBEAFE",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 12,
              }}
            >
              <Wrench size={20} color="#4F46E5" />
            </View>

            <View style={{ flex: 1, justifyContent: "center" }}>
              <Text
                style={{
                  fontSize: 15.5,
                  fontWeight: "700",
                  color: isDark ? "#FFFFFF" : "#0F172A",
                  letterSpacing: -0.2,
                }}
                numberOfLines={1}
              >
                {tool.description || "Equipment Unit"}
              </Text>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4, flexWrap: "wrap" }}>
                <Text style={{ fontSize: 11.5, fontWeight: "600", color: isDark ? "#94A3B8" : "#64748B" }}>
                  ID:
                </Text>
                <View
                  style={{
                    backgroundColor: isDark ? "#27272A" : "#F1F5F9",
                    paddingHorizontal: 7,
                    paddingVertical: 1.5,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: isDark ? "#3F3F46" : "#E2E8F0",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                      fontWeight: "700",
                      color: isDark ? "#E2E8F0" : "#1E293B",
                    }}
                    numberOfLines={1}
                  >
                    {tool.toolId}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Status Badge */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 6,
              borderWidth: 1,
              backgroundColor: badgeBg,
              borderColor: badgeBorder,
            }}
          >
            {isExpired ? (
              <AlertTriangle size={10} color={badgeText} />
            ) : (
              <Clock size={10} color={badgeText} />
            )}
            <Text
              style={{
                fontSize: 10,
                fontWeight: "800",
                letterSpacing: 0.3,
                color: badgeText,
              }}
            >
              {isExpired
                ? daysOverdue > 0
                  ? `EXPIRED ${daysOverdue}D AGO`
                  : "EXPIRED"
                : `IN ${daysRemaining}D`}
            </Text>
          </View>
        </View>

        {/* Contained Inset Specs Box */}
        <View
          style={{
            backgroundColor: isDark ? "#18181B" : "#F8FAFC",
            borderRadius: 14,
            paddingHorizontal: 12,
            paddingVertical: 10,
            marginVertical: 4,
            borderWidth: 1,
            borderColor: isDark ? "#27272A" : "#E2E8F0",
            gap: 8,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 5 }}>
              <FolderGit2 size={12} color={isDark ? "#94A3B8" : "#64748B"} />
              <Text
                style={{ fontSize: 11.5, color: isDark ? "#94A3B8" : "#64748B", flexShrink: 1 }}
                numberOfLines={1}
              >
                Project:{" "}
                <Text style={{ fontWeight: "700", color: isDark ? "#F1F5F9" : "#0F172A" }}>
                  {projName}
                </Text>
              </Text>
            </View>

            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 5 }}>
              <MapPin size={12} color={isDark ? "#94A3B8" : "#64748B"} />
              <Text
                style={{ fontSize: 11.5, color: isDark ? "#94A3B8" : "#64748B", flexShrink: 1 }}
                numberOfLines={1}
              >
                Store:{" "}
                <Text style={{ fontWeight: "700", color: isDark ? "#F1F5F9" : "#0F172A" }}>
                  {storeName}
                </Text>
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Clock size={12} color={isDark ? "#94A3B8" : "#64748B"} />
              <Text
                style={{ fontSize: 11.5, color: isDark ? "#94A3B8" : "#64748B", flexShrink: 1 }}
                numberOfLines={1}
              >
                Validity:{" "}
                <Text style={{ fontWeight: "700", color: isDark ? "#F1F5F9" : "#0F172A" }}>
                  {validityText}
                </Text>
              </Text>
            </View>

            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Calendar size={12} color={isDark ? "#94A3B8" : "#64748B"} />
              <Text
                style={{ fontSize: 11.5, color: isDark ? "#94A3B8" : "#64748B", flexShrink: 1 }}
                numberOfLines={1}
              >
                Due:{" "}
                <Text style={{ fontWeight: "700", color: isDark ? "#F1F5F9" : "#0F172A" }}>
                  {dueDateFormatted}
                </Text>
              </Text>
            </View>
          </View>
        </View>

        {/* Bottom Action Row */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 10,
            borderTopWidth: 1,
            borderTopColor: isDark ? "#27272A" : "#F1F5F9",
            marginTop: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Clock size={13} color={badgeText} />
            <Text style={{ fontSize: 11.5, fontWeight: "600", color: isDark ? "#94A3B8" : "#64748B" }}>
              {isExpired ? "Inspection Overdue" : "Renewal Due Soon"}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => onViewInStore(tool)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              backgroundColor: isDark ? "rgba(99, 102, 241, 0.16)" : "#EEF2FF",
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: isDark ? "rgba(99, 102, 241, 0.3)" : "#DBEAFE",
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#4F46E5" }}>
              View in Store
            </Text>
            <ChevronRight size={13} color="#4F46E5" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  }
);

/* ─── Memoized Guest Card Component ─── */
const GuestCard = React.memo(
  ({
    guest,
    isDark,
    theme,
    isRejecting,
    actionLoading,
    onStartReject,
    onCancelReject,
    onConfirmReject,
    onExtend,
  }: {
    guest: GuestNotificationRecord;
    isDark: boolean;
    theme: any;
    isRejecting: boolean;
    actionLoading: boolean;
    onStartReject: (guestId: string) => void;
    onCancelReject: () => void;
    onConfirmReject: (guest: GuestNotificationRecord) => void;
    onExtend: (guest: GuestNotificationRecord) => void;
  }) => {
    const hoursLeft = guest.hoursRemaining ?? 24;
    const daysLeft = guest.daysRemaining ?? 1;
    const isExpired = Boolean(guest.isExpired);

    const badgeBg = isExpired
      ? isDark
        ? "rgba(239, 68, 68, 0.18)"
        : "#FEE2E2"
      : isDark
      ? "rgba(245, 158, 11, 0.18)"
      : "#FEF3C7";
    const badgeBorder = isExpired
      ? isDark
        ? "rgba(239, 68, 68, 0.35)"
        : "#FECACA"
      : isDark
      ? "rgba(245, 158, 11, 0.35)"
      : "#FDE68A";
    const badgeText = isExpired
      ? isDark
        ? "#F87171"
        : "#DC2626"
      : isDark
      ? "#FBBF24"
      : "#B45309";

    return (
      <View
        style={{
          backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
          borderRadius: 18,
          borderWidth: 1,
          borderColor: isDark ? "#2E2E33" : "#E2E8F0",
          padding: 16,
          marginBottom: 12,
          ...Platform.select({
            ios: {
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: isDark ? 0 : 0.05,
              shadowRadius: 8,
            },
            android: {
              elevation: 2,
            },
            default: {
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)",
            },
          }),
        }}
      >
        {/* Row 1: Squircle Avatar + Name + Phone Pill + Expiry Badge */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            marginBottom: 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 8 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: isDark ? "rgba(99, 102, 241, 0.16)" : "#EEF2FF",
                borderWidth: 1,
                borderColor: isDark ? "rgba(99, 102, 241, 0.3)" : "#DBEAFE",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 12,
              }}
            >
              {isExpired ? (
                <ShieldAlert size={20} color="#EF4444" />
              ) : (
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "800",
                    color: "#4F46E5",
                  }}
                >
                  {guest.name ? guest.name.charAt(0).toUpperCase() : "G"}
                </Text>
              )}
            </View>

            <View style={{ flex: 1, justifyContent: "center" }}>
              <Text
                style={{
                  fontSize: 15.5,
                  fontWeight: "700",
                  color: isDark ? "#FFFFFF" : "#0F172A",
                  letterSpacing: -0.2,
                }}
                numberOfLines={1}
              >
                {guest.name}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                <View
                  style={{
                    backgroundColor: isDark ? "#27272A" : "#F1F5F9",
                    paddingHorizontal: 7,
                    paddingVertical: 1.5,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: isDark ? "#3F3F46" : "#E2E8F0",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      color: isDark ? "#CBD5E1" : "#334155",
                      fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                      fontWeight: "700",
                    }}
                  >
                    {guest.formattedPhone || `+91 ${guest.phone}`}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 6,
              borderWidth: 1,
              backgroundColor: badgeBg,
              borderColor: badgeBorder,
            }}
          >
            <Clock size={10} color={badgeText} />
            <Text
              style={{
                fontSize: 10,
                fontWeight: "800",
                letterSpacing: 0.3,
                color: badgeText,
              }}
            >
              {isExpired
                ? "EXPIRED"
                : daysLeft <= 1
                ? `IN ${hoursLeft}H`
                : `IN ${daysLeft}D`}
            </Text>
          </View>
        </View>

        {/* Row 2: Inset Specs Box */}
        <View
          style={{
            backgroundColor: isDark ? "#18181B" : "#F8FAFC",
            borderRadius: 14,
            borderWidth: 1,
            borderColor: isDark ? "#27272A" : "#E2E8F0",
            paddingHorizontal: 12,
            paddingVertical: 10,
            marginVertical: 4,
            flexDirection: "row",
            flexWrap: "wrap",
          }}
        >
          <View style={{ width: "50%", paddingVertical: 2, paddingRight: 4 }}>
            <Text style={{ fontSize: 9.5, fontWeight: "700", color: theme.textSecondary }}>
              ORGANIZATION:
            </Text>
            <Text
              style={{ fontSize: 11, fontWeight: "600", color: theme.text }}
              numberOfLines={1}
            >
              {guest.organization || "Guest / Inspector"}
            </Text>
          </View>

          <View style={{ width: "50%", paddingVertical: 2, paddingLeft: 4 }}>
            <Text style={{ fontSize: 9.5, fontWeight: "700", color: theme.textSecondary }}>
              PURPOSE:
            </Text>
            <Text
              style={{ fontSize: 11, fontWeight: "600", color: theme.text }}
              numberOfLines={1}
            >
              {guest.purpose || "Audits & Tracking"}
            </Text>
          </View>

          <View style={{ width: "50%", paddingVertical: 2, paddingRight: 4, marginTop: 4 }}>
            <Text style={{ fontSize: 9.5, fontWeight: "700", color: theme.textSecondary }}>
              CREATED BY:
            </Text>
            <Text
              style={{ fontSize: 11, fontWeight: "600", color: theme.text }}
              numberOfLines={1}
            >
              {guest.createdBy?.name || "Admin"}
            </Text>
          </View>

          <View style={{ width: "50%", paddingVertical: 2, paddingLeft: 4, marginTop: 4 }}>
            <Text style={{ fontSize: 9.5, fontWeight: "700", color: theme.textSecondary }}>
              VALID UNTIL:
            </Text>
            <Text
              style={{ fontSize: 11, fontWeight: "600", color: theme.text }}
              numberOfLines={1}
            >
              {new Date(guest.expiresAt).toLocaleDateString("en-IN", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </Text>
          </View>
        </View>

        {/* Row 3: Action Buttons */}
        {isRejecting ? (
          <View
            style={{
              backgroundColor: isDark ? "rgba(245, 158, 11, 0.12)" : "#FFFBEB",
              borderRadius: 10,
              borderWidth: 1,
              borderColor: isDark ? "rgba(245, 158, 11, 0.3)" : "#FDE68A",
              padding: 10,
              gap: 6,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#D97706" }}>
              Decline Extension Request?
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: theme.textSecondary,
                lineHeight: 15,
              }}
            >
              Access will remain valid until scheduled expiry on{" "}
              {new Date(guest.expiresAt).toLocaleDateString("en-IN", {
                month: "short",
                day: "numeric",
              })}
              , after which the account expires.
            </Text>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 4,
              }}
            >
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onCancelReject}
                disabled={actionLoading}
                style={{
                  paddingVertical: 5,
                  paddingHorizontal: 12,
                  borderRadius: 6,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: "600", color: theme.textSecondary }}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => onConfirmReject(guest)}
                disabled={actionLoading}
                style={{
                  backgroundColor: "#D97706",
                  paddingVertical: 5,
                  paddingHorizontal: 12,
                  borderRadius: 6,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
                  {actionLoading ? "Updating..." : "Decline Extension"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View
            style={{
              flexDirection: "row",
              gap: 8,
              alignItems: "center",
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: isDark ? "#27272A" : "#F1F5F9",
              marginTop: 8,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onStartReject(guest._id)}
              style={{
                flex: 1,
                paddingVertical: 7,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: isDark ? "rgba(239, 68, 68, 0.35)" : "#FECACA",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: isDark ? "rgba(239, 68, 68, 0.14)" : "#FEF2F2",
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#DC2626" }}>
                Reject Extension
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onExtend(guest)}
              style={{
                flex: 1,
                paddingVertical: 7,
                borderRadius: 10,
                backgroundColor: isDark ? "rgba(99, 102, 241, 0.16)" : "#EEF2FF",
                borderWidth: 1,
                borderColor: isDark ? "rgba(99, 102, 241, 0.3)" : "#DBEAFE",
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#4F46E5" }}>
                Confirm Extension
              </Text>
              <ChevronRight size={13} color="#4F46E5" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }
);

/* ─── Main NotificationBell Component ─── */
export const NotificationBell: React.FC<NotificationBellProps> = ({
  buttonStyle,
  iconSize = 18,
}) => {
  const router = useRouter();
  const { theme, isDark } = useAppTheme();
  const { user } = useAuthStore();
  const { height: screenHeight } = useWindowDimensions();
  // Static modal height so modal frame never collapses or expands dynamically when toggling categories
  const modalHeight = Math.round(Math.min(screenHeight * 0.82, 680));

  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [expiringTools, setExpiringTools] = useState<ExpiringToolNotificationRecord[]>([]);
  const [expiringGuests, setExpiringGuests] = useState<GuestNotificationRecord[]>([]);

  const [activeTab, setActiveTab] = useState<NotificationTab>("all");
  const [toolSubFilter, setToolSubFilter] = useState<ToolSubFilter>("all");
  const [rejectingGuestId, setRejectingGuestId] = useState<string | null>(null);

  // Storage for dismissed items
  const [dismissedToolIds, setDismissedToolIds] = useState<Set<string>>(new Set());
  const [dismissedGuestIds, setDismissedGuestIds] = useState<Set<string>>(new Set());

  // Pulse animation for notification badge
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Load dismissed sets from storage once
  useEffect(() => {
    async function loadDismissed() {
      try {
        const [toolsRaw, guestsRaw] = await Promise.all([
          secureStorage.getItemAsync(STORAGE_KEYS.DISMISSED_TOOL_NOTIFICATIONS),
          secureStorage.getItemAsync(STORAGE_KEYS.DISMISSED_GUEST_NOTIFICATIONS),
        ]);
        if (toolsRaw) setDismissedToolIds(new Set(JSON.parse(toolsRaw)));
        if (guestsRaw) setDismissedGuestIds(new Set(JSON.parse(guestsRaw)));
      } catch (err) {
        console.warn("[NotificationBell] Failed to load dismissed IDs:", err);
      }
    }
    loadDismissed();
  }, []);

  const canManageGuests = useMemo(() => {
    if (!user) return false;
    if (user.role === "Admin") return true;
    const allowed = user.allowedPages || [];
    return allowed.includes("/users") || allowed.includes("/users/guests");
  }, [user]);

  // Fetch notifications from backend with silent background refresh
  const loadNotifications = useCallback(
    async (showSpinner = false) => {
      if (!user) return;
      if (showSpinner) setLoading(true);

      try {
        const promises: Promise<any>[] = [
          toolService.getExpiringNotifications().catch((err) => {
            console.warn("[NotificationBell] Failed to fetch tool notifications:", err);
            return { success: false, data: [] };
          }),
        ];

        if (canManageGuests) {
          promises.push(
            guestUserService.getExpiringNotifications().catch((err) => {
              console.warn("[NotificationBell] Failed to fetch guest notifications:", err);
              return { success: false, data: [] };
            })
          );
        }

        const [toolRes, guestRes] = await Promise.all(promises);

        if (toolRes?.success && Array.isArray(toolRes.data)) {
          setExpiringTools(toolRes.data);
        }
        if (guestRes?.success && Array.isArray(guestRes.data)) {
          setExpiringGuests(guestRes.data as GuestNotificationRecord[]);
        }
      } catch (e) {
        console.warn("[NotificationBell] Load notifications error:", e);
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [user, canManageGuests]
  );

  // Initial load on mount and periodic background polling
  useEffect(() => {
    if (!user) return;
    loadNotifications(false);

    const interval = setInterval(() => {
      loadNotifications(false);
    }, 45000);

    return () => clearInterval(interval);
  }, [user, loadNotifications]);

  // When modal opens: silent background sync (NO blocking spinner if items already exist!)
  useEffect(() => {
    if (modalVisible && user) {
      const hasCached = expiringTools.length > 0 || expiringGuests.length > 0;
      loadNotifications(!hasCached);
    }
  }, [modalVisible, user, loadNotifications]);

  // Active / Visible items
  const visibleTools = useMemo(
    () => expiringTools.filter((t) => !dismissedToolIds.has(t._id)),
    [expiringTools, dismissedToolIds]
  );

  const visibleGuests = useMemo(
    () => expiringGuests.filter((g) => !dismissedGuestIds.has(g._id)),
    [expiringGuests, dismissedGuestIds]
  );

  const effectiveGuestsCount = canManageGuests ? visibleGuests.length : 0;
  const totalUnreadCount = visibleTools.length + effectiveGuestsCount;

  const expiredTools = useMemo(() => visibleTools.filter((t) => t.isExpired), [visibleTools]);
  const expiringSoonTools = useMemo(() => visibleTools.filter((t) => !t.isExpired), [visibleTools]);

  const filteredTools = useMemo(() => {
    if (toolSubFilter === "expired") return expiredTools;
    if (toolSubFilter === "expiring_soon") return expiringSoonTools;
    return visibleTools;
  }, [toolSubFilter, expiredTools, expiringSoonTools, visibleTools]);

  const hasExpiredItems = expiredTools.length > 0 || visibleGuests.some((g) => g.isExpired);

  // Badge pulse animation
  useEffect(() => {
    if (totalUnreadCount > 0) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [totalUnreadCount, pulseAnim]);

  // Clear All action
  const handleClearAll = useCallback(async () => {
    const newToolIds = new Set([...dismissedToolIds, ...expiringTools.map((t) => t._id)]);
    const newGuestIds = new Set([...dismissedGuestIds, ...expiringGuests.map((g) => g._id)]);

    setDismissedToolIds(newToolIds);
    setDismissedGuestIds(newGuestIds);

    try {
      await Promise.all([
        secureStorage.setItemAsync(
          STORAGE_KEYS.DISMISSED_TOOL_NOTIFICATIONS,
          JSON.stringify(Array.from(newToolIds))
        ),
        secureStorage.setItemAsync(
          STORAGE_KEYS.DISMISSED_GUEST_NOTIFICATIONS,
          JSON.stringify(Array.from(newGuestIds))
        ),
      ]);
      toast.success("All notifications cleared");
    } catch (err) {
      console.warn("[NotificationBell] Failed to persist dismissed IDs:", err);
    }
  }, [dismissedToolIds, dismissedGuestIds, expiringTools, expiringGuests]);

  // Restore All action
  const handleRestoreAll = useCallback(async () => {
    setDismissedToolIds(new Set());
    setDismissedGuestIds(new Set());
    try {
      await Promise.all([
        secureStorage.setItemAsync(STORAGE_KEYS.DISMISSED_TOOL_NOTIFICATIONS, JSON.stringify([])),
        secureStorage.setItemAsync(STORAGE_KEYS.DISMISSED_GUEST_NOTIFICATIONS, JSON.stringify([])),
      ]);
      toast.info("Notifications restored");
    } catch (err) {
      console.warn("[NotificationBell] Failed to clear storage:", err);
    }
  }, []);

  // Decline Guest Extension
  const handleConfirmReject = useCallback(async (guest: GuestNotificationRecord) => {
    setActionLoading(true);
    // Optimistically remove from list immediately for 0ms lag
    setExpiringGuests((prev) => prev.filter((g) => g._id !== guest._id));
    setRejectingGuestId(null);

    try {
      const res = await guestUserService.rejectGuestUser(
        guest._id,
        "Extension declined by administrator - access remains valid until scheduled validity end",
        false
      );
      if (res.success) {
        const expDate = new Date(guest.expiresAt).toLocaleDateString("en-IN", {
          month: "short",
          day: "numeric",
        });
        toast.info(`Extension declined for ${guest.name}. Active until ${expDate}.`);
        loadNotifications(false);
      }
    } catch (err: any) {
      // Revert if failed
      setExpiringGuests((prev) => [...prev, guest]);
      toast.error(err?.response?.data?.message || err?.message || "Failed to decline extension");
    } finally {
      setActionLoading(false);
    }
  }, [loadNotifications]);

  // Navigate to extend guest user with smooth decoupled transition
  const handleNavigateToExtend = useCallback((guest: GuestNotificationRecord) => {
    setModalVisible(false);
    setRejectingGuestId(null);
    setTimeout(() => {
      router.push({
        pathname: "/users",
        params: { tab: "guests", extendGuestId: guest._id },
      });
    }, 60);
  }, [router]);

  // Navigate to store tools with smooth decoupled transition
  const handleViewInStore = useCallback((tool: ExpiringToolNotificationRecord) => {
    setModalVisible(false);
    const storeId = tool.store?._id || tool.currentSite?._id;
    setTimeout(() => {
      if (storeId) {
        router.push({
          pathname: "/stores/[id]",
          params: { id: storeId, search: tool.toolId },
        } as any);
      } else {
        router.push({
          pathname: "/(tabs)/tools",
          params: { search: tool.toolId },
        } as any);
      }
    }, 60);
  }, [router]);

  // Flattened data list for virtualized FlatList
  const listData = useMemo<NotificationListItem[]>(() => {
    const items: NotificationListItem[] = [];
    const showGuests = activeTab === "guests" || (activeTab === "all" && toolSubFilter === "all");

    // Guest alerts first if active (never shown when filtering tools by Expired / In 3 Months)
    if (showGuests) {
      if (canManageGuests && visibleGuests.length > 0) {
        if (activeTab === "all" && filteredTools.length > 0) {
          items.push({
            id: "header-guests",
            itemType: "guest_section_header",
            title: "Guest Access Expiry (Day 14 Alerts)",
            count: visibleGuests.length,
          });
        }
        visibleGuests.forEach((g) => {
          items.push({ id: `guest-${g._id}`, itemType: "guest", data: g });
        });
      }
    }

    // Tool alerts
    if (activeTab === "all" || activeTab === "tools") {
      if (filteredTools.length > 0) {
        if (showGuests && visibleGuests.length > 0 && canManageGuests) {
          items.push({
            id: "header-tools",
            itemType: "tool_section_header",
            title: "Tool Validity Alerts",
            count: filteredTools.length,
          });
        }
        filteredTools.forEach((t) => {
          items.push({ id: `tool-${t._id}`, itemType: "tool", data: t });
        });
      }
    }

    return items;
  }, [activeTab, toolSubFilter, canManageGuests, visibleGuests, filteredTools]);

  // FlatList Render Item
  const renderItem = useCallback(
    ({ item }: { item: NotificationListItem }) => {
      if (item.itemType === "guest_section_header" || item.itemType === "tool_section_header") {
        return (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingVertical: 4,
              paddingHorizontal: 2,
              marginBottom: 6,
              marginTop: item.itemType === "tool_section_header" ? 8 : 2,
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: "800",
                color: theme.textSecondary,
                textTransform: "uppercase",
                letterSpacing: 0.5,
              }}
            >
              {item.title} ({item.count})
            </Text>
          </View>
        );
      }

      if (item.itemType === "guest") {
        return (
          <GuestCard
            guest={item.data}
            isDark={isDark}
            theme={theme}
            isRejecting={rejectingGuestId === item.data._id}
            actionLoading={actionLoading}
            onStartReject={(id) => setRejectingGuestId(id)}
            onCancelReject={() => setRejectingGuestId(null)}
            onConfirmReject={handleConfirmReject}
            onExtend={handleNavigateToExtend}
          />
        );
      }

      return (
        <ToolCard
          tool={item.data}
          isDark={isDark}
          theme={theme}
          onViewInStore={handleViewInStore}
        />
      );
    },
    [
      isDark,
      theme,
      rejectingGuestId,
      actionLoading,
      handleConfirmReject,
      handleNavigateToExtend,
      handleViewInStore,
    ]
  );

  const keyExtractor = useCallback((item: NotificationListItem) => item.id, []);

  if (!user) return null;

  return (
    <>
      {/* ── Bell Trigger Button ── */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setModalVisible(true)}
        style={[
          {
            width: 38,
            height: 38,
            borderRadius: 12,
            backgroundColor: isDark ? "#262626" : "#F1F5F9",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: isDark ? "#2E2E33" : "#E2E8F0",
            position: "relative",
          },
          buttonStyle,
        ]}
        accessibilityLabel="Notifications"
      >
        <Bell size={iconSize} color={theme.text} />

        {totalUnreadCount > 0 && (
          <Animated.View
            style={{
              position: "absolute",
              top: -4,
              right: -4,
              minWidth: 18,
              height: 18,
              borderRadius: 9,
              backgroundColor: hasExpiredItems ? "#EF4444" : "#F59E0B",
              paddingHorizontal: 4,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 2,
              borderColor: isDark ? "#1E1E1E" : "#FFFFFF",
              transform: [{ scale: pulseAnim }],
            }}
          >
            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 10,
                fontWeight: "800",
                lineHeight: 12,
              }}
            >
              {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
            </Text>
          </Animated.View>
        )}
      </TouchableOpacity>

      {/* ── Notifications Modal Dialog ── */}
      <Modal
        visible={modalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
        statusBarTranslucent
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: Platform.OS === "ios" ? 44 : 28,
          }}
        >
          {/* Backdrop Touch to Dismiss Outside */}
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setModalVisible(false)}
            style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}
          />

          {/* Floating Modal Card */}
          <View
            style={{
              width: "100%",
              maxWidth: 440,
              height: modalHeight,
              maxHeight: modalHeight,
              backgroundColor: isDark ? "#121212" : "#F8FAFC",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: isDark ? "#2E2E33" : "#E2E8F0",
              overflow: "hidden",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 12 },
              shadowOpacity: 0.35,
              shadowRadius: 24,
              elevation: 14,
              zIndex: 10,
              display: "flex",
              flexDirection: "column",
            }}
          >
          {/* Header */}
          <View
            style={{
              paddingHorizontal: 16,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderColor: theme.border,
              backgroundColor: theme.headerBg,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: hasExpiredItems
                    ? isDark
                      ? "rgba(239, 68, 68, 0.2)"
                      : "#FEE2E2"
                    : isDark
                    ? "rgba(245, 158, 11, 0.2)"
                    : "#FEF3C7",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {hasExpiredItems ? (
                  <AlertTriangle size={18} color="#EF4444" />
                ) : (
                  <Clock size={18} color="#F59E0B" />
                )}
              </View>

              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "800",
                      color: theme.text,
                      letterSpacing: -0.3,
                    }}
                  >
                    Notifications
                  </Text>
                  {totalUnreadCount > 0 && (
                    <View
                      style={{
                        backgroundColor: hasExpiredItems
                          ? isDark
                            ? "rgba(239, 68, 68, 0.2)"
                            : "#FEE2E2"
                          : isDark
                          ? "rgba(245, 158, 11, 0.2)"
                          : "#FEF3C7",
                        borderRadius: 12,
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "800",
                          color: hasExpiredItems ? "#EF4444" : "#D97706",
                        }}
                      >
                        {totalUnreadCount} Active Alert{totalUnreadCount === 1 ? "" : "s"}
                      </Text>
                    </View>
                  )}
                </View>
                <Text
                  style={{
                    fontSize: 11,
                    color: theme.textSecondary,
                    fontWeight: "500",
                    marginTop: 1,
                  }}
                >
                  Tool Validity & Guest Compliance
                </Text>
              </View>
            </View>

            {/* Actions: Refresh & Close */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => loadNotifications(true)}
                disabled={loading}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: isDark ? "#262626" : "#F1F5F9",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                accessibilityLabel="Refresh"
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#4F46E5" />
                ) : (
                  <RotateCw size={16} color={theme.text} />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setModalVisible(false)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: isDark ? "#262626" : "#F1F5F9",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                accessibilityLabel="Close"
              >
                <X size={18} color={theme.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Category Tabs: All, Tools, Guests */}
          <View
            style={{
              flexDirection: "row",
              paddingHorizontal: 12,
              paddingVertical: 8,
              backgroundColor: theme.headerBg,
              borderBottomWidth: 1,
              borderColor: theme.border,
              gap: 6,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                setActiveTab("all");
                setToolSubFilter("all");
              }}
              style={{
                flex: 1,
                paddingVertical: 6.5,
                paddingHorizontal: 10,
                borderRadius: 10,
                backgroundColor: activeTab === "all" ? "#2563EB" : isDark ? "#262626" : "#FFFFFF",
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: activeTab === "all" ? "#2563EB" : isDark ? "#333333" : "#E2E8F0",
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: activeTab === "all" ? "700" : "600",
                  color: activeTab === "all" ? "#FFFFFF" : isDark ? "#CBD5E1" : "#475569",
                }}
              >
                All ({totalUnreadCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                setActiveTab("tools");
                setToolSubFilter("all");
              }}
              style={{
                flex: 1,
                paddingVertical: 6.5,
                paddingHorizontal: 10,
                borderRadius: 10,
                backgroundColor: activeTab === "tools" ? "#2563EB" : isDark ? "#262626" : "#FFFFFF",
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 5,
                borderWidth: 1,
                borderColor: activeTab === "tools" ? "#2563EB" : isDark ? "#333333" : "#E2E8F0",
              }}
            >
              <Wrench size={13} color={activeTab === "tools" ? "#FFFFFF" : isDark ? "#94A3B8" : "#64748B"} />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: activeTab === "tools" ? "700" : "600",
                  color: activeTab === "tools" ? "#FFFFFF" : isDark ? "#CBD5E1" : "#475569",
                }}
              >
                Tools ({visibleTools.length})
              </Text>
            </TouchableOpacity>

            {canManageGuests && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  setActiveTab("guests");
                  setToolSubFilter("all");
                }}
                style={{
                  flex: 1,
                  paddingVertical: 6.5,
                  paddingHorizontal: 10,
                  borderRadius: 10,
                  backgroundColor: activeTab === "guests" ? "#2563EB" : isDark ? "#262626" : "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "row",
                  gap: 5,
                  borderWidth: 1,
                  borderColor: activeTab === "guests" ? "#2563EB" : isDark ? "#333333" : "#E2E8F0",
                }}
              >
                <Clock size={13} color={activeTab === "guests" ? "#FFFFFF" : isDark ? "#94A3B8" : "#64748B"} />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: activeTab === "guests" ? "700" : "600",
                    color: activeTab === "guests" ? "#FFFFFF" : isDark ? "#CBD5E1" : "#475569",
                  }}
                >
                  Guests ({effectiveGuestsCount})
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Tool Sub-Filter Pills (All, Expired, In 3 Months) */}
          {(activeTab === "tools" || (activeTab === "all" && visibleTools.length > 0)) && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 14,
                paddingVertical: 7,
                backgroundColor: isDark ? "#121212" : "#F8FAFC",
                borderBottomWidth: 1,
                borderColor: theme.border,
                gap: 6,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "600", color: theme.textSecondary, marginRight: 2 }}>
                Filter:
              </Text>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setToolSubFilter("all")}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 3.5,
                  borderRadius: 12,
                  borderWidth: 1,
                  backgroundColor: toolSubFilter === "all" ? "#2563EB" : isDark ? "#1E1E1E" : "#FFFFFF",
                  borderColor: toolSubFilter === "all" ? "#2563EB" : isDark ? "#2E2E33" : "#E2E8F0",
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: toolSubFilter === "all" ? "700" : "600",
                    color: toolSubFilter === "all" ? "#FFFFFF" : isDark ? "#CBD5E1" : "#475569",
                  }}
                >
                  All ({visibleTools.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  setActiveTab("tools");
                  setToolSubFilter("expired");
                }}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 6,
                  backgroundColor:
                    toolSubFilter === "expired"
                      ? isDark
                        ? "rgba(239, 68, 68, 0.25)"
                        : "#FEE2E2"
                      : "transparent",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#EF4444" }} />
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: toolSubFilter === "expired" ? "700" : "500",
                    color: toolSubFilter === "expired" ? "#EF4444" : theme.textSecondary,
                  }}
                >
                  Expired ({expiredTools.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  setActiveTab("tools");
                  setToolSubFilter("expiring_soon");
                }}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 6,
                  backgroundColor:
                    toolSubFilter === "expiring_soon"
                      ? isDark
                        ? "rgba(245, 158, 11, 0.25)"
                        : "#FEF3C7"
                      : "transparent",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#F59E0B" }} />
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: toolSubFilter === "expiring_soon" ? "700" : "500",
                    color: toolSubFilter === "expiring_soon" ? "#D97706" : theme.textSecondary,
                  }}
                >
                  In 3 Mos ({expiringSoonTools.length})
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Virtualized Cards List */}
          {loading && totalUnreadCount === 0 ? (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10 }}>
              <ActivityIndicator size="large" color="#4F46E5" />
              <Text style={{ fontSize: 13, color: theme.textSecondary, fontWeight: "500" }}>
                Checking tool validity & compliance...
              </Text>
            </View>
          ) : totalUnreadCount === 0 ? (
            /* Global Empty State */
            <View style={{ flex: 1, paddingVertical: 60, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" }}>
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  backgroundColor: isDark ? "rgba(16, 185, 129, 0.15)" : "#D1FAE5",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 12,
                }}
              >
                <CheckCircle2 size={30} color="#10B981" />
              </View>
              <Text style={{ fontSize: 15, fontWeight: "800", color: theme.text, marginBottom: 4 }}>
                No Pending Expiry Alerts
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: theme.textSecondary,
                  textAlign: "center",
                  lineHeight: 18,
                  maxWidth: 280,
                }}
              >
                {dismissedToolIds.size > 0 || dismissedGuestIds.size > 0
                  ? "All active alerts have been cleared."
                  : "All equipment validities and guest user accounts are in compliance."}
              </Text>

              {(dismissedToolIds.size > 0 || dismissedGuestIds.size > 0) && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleRestoreAll}
                  style={{
                    marginTop: 18,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingVertical: 8,
                    paddingHorizontal: 14,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: theme.border,
                    backgroundColor: isDark ? "#262626" : "#FFFFFF",
                  }}
                >
                  <RotateCw size={14} color="#4F46E5" />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#4F46E5" }}>
                    Restore Cleared Alerts
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <FlatList
              style={{ flex: 1, backgroundColor: isDark ? "#121212" : "#F8FAFC" }}
              contentContainerStyle={{ padding: 14, paddingBottom: 24, flexGrow: 1 }}
              data={listData}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              initialNumToRender={8}
              maxToRenderPerBatch={8}
              windowSize={5}
              removeClippedSubviews={Platform.OS === "android"}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={{ flex: 1, paddingVertical: 40, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 13, color: theme.textSecondary, fontWeight: "500", textAlign: "center" }}>
                    {toolSubFilter === "expiring_soon"
                      ? "No tools expiring within the next 3 months."
                      : toolSubFilter === "expired"
                      ? "No expired tools found."
                      : activeTab === "guests"
                      ? "No pending guest expiry alerts."
                      : "No items match the selected filter."}
                  </Text>
                </View>
              }
            />
          )}

          {/* Popover Footer: Clear All Button + View All Nav Link */}
          <View
            style={{
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderTopWidth: 1,
              borderColor: theme.border,
              backgroundColor: theme.headerBg,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            {totalUnreadCount > 0 ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleClearAll}
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                accessibilityLabel="Clear All Notifications"
              >
                <Trash2 size={14} color="#EF4444" />
                <Text style={{ fontSize: 12, fontWeight: "800", color: "#EF4444" }}>
                  Clear All
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <CheckCheck size={14} color="#10B981" />
                <Text style={{ fontSize: 11, fontWeight: "600", color: theme.textSecondary }}>
                  All clear
                </Text>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                setModalVisible(false);
                setTimeout(() => {
                  if (activeTab === "guests") {
                    router.push({ pathname: "/users", params: { tab: "guests" } });
                  } else {
                    router.push({ pathname: "/(tabs)/tools", params: { status: "Expired" } });
                  }
                }, 60);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#4F46E5" }}>
                {activeTab === "guests" ? "Open Guest Management" : "View Expired Tools"}
              </Text>
              <ChevronRight size={14} color="#4F46E5" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  </>
);
};

export default NotificationBell;
