import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  Linking,
} from "react-native";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import {
  Plus,
  Phone,
  Mail,
  Building2,
  Edit2,
  Trash2,
  MapPin,
  Recycle,
  Truck,
  Search,
  X,
} from "lucide-react-native";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuthStore } from "@/features/auth/store/authStore";
import { hasPageAccess } from "@/utils/permissions";
import { profileService } from "@/features/profiles/services/profileService";
import { ProfileRecord, ProfileType } from "@/features/profiles/types";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { Card } from "@/components/ui/Card";
import { Loader } from "@/components/ui/Loader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";

const TABS: { label: string; type: ProfileType; icon: any }[] = [
  { label: "Subcontractors", type: "Subcontractor", icon: Building2 },
  { label: "Scrap Dealers", type: "ScrapDealer", icon: Recycle },
  { label: "Suppliers", type: "Supplier", icon: Truck },
];

function getInitials(name: string): string {
  if (!name) return "PR";
  const clean = name.trim();
  const words = clean.split(/\s+/);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  const parts = clean.split(/[_\-\.]/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  if (clean.toLowerCase().startsWith("billaa") || clean.toLowerCase() === "billaaaaa") {
    return "BA";
  }
  if (clean.toLowerCase().startsWith("chandru") && clean.length > 7) {
    return "CR";
  }
  return clean.slice(0, 2).toUpperCase();
}

function getAvatarStyle(index: number) {
  const palette = [
    { bg: "#4F46E5", text: "#FFFFFF" }, // Indigo (Card 1 BA)
    { bg: "#2563EB", text: "#FFFFFF" }, // Blue (Card 2 BI)
    { bg: "#059669", text: "#FFFFFF" }, // Emerald (Card 3 CR)
    { bg: "#7C3AED", text: "#FFFFFF" }, // Violet
    { bg: "#D97706", text: "#FFFFFF" }, // Amber
    { bg: "#0891B2", text: "#FFFFFF" }, // Cyan
  ];
  return palette[index % palette.length];
}

function getBadgeStyle(index: number) {
  const styles = [
    { bg: "#EEF2FF", border: "#C7D2FE", text: "#4F46E5" }, // Card 1 (SUB-0003)
    { bg: "#EFF6FF", border: "#BFDBFE", text: "#2563EB" }, // Card 2 (SUB-0002)
    { bg: "#ECFDF5", border: "#A7F3D0", text: "#059669" }, // Card 3 (Code: 001)
    { bg: "#F5F3FF", border: "#DDD6FE", text: "#7C3AED" },
  ];
  return styles[index % styles.length];
}

export default function ProfilesScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme, isDark } = useAppTheme();

  const [activeTab, setActiveTab] = useState<ProfileType>("Subcontractor");
  const [searchQuery, setSearchQuery] = useState("");
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deletingProfile, setDeletingProfile] = useState<ProfileRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const isAdmin = user?.role === "Admin";
  const canManage = Boolean(
    user &&
      user.role !== "Guest" &&
      user.role !== "Vendor" &&
      (isAdmin || hasPageAccess(user.allowedPages, "/profiles"))
  );

  const canDeleteProfile = (item: ProfileRecord): boolean => {
    if (!canManage) return false;
    if (isAdmin) return true;
    const createdBy = item.createdBy;
    if (!createdBy || !user) return false;
    const userId = user.id || (user as any)._id;
    if (createdBy._id && userId && String(createdBy._id) === String(userId)) {
      return true;
    }
    if (
      createdBy.email &&
      user.email &&
      createdBy.email.toLowerCase() === user.email.toLowerCase()
    ) {
      return true;
    }
    if (createdBy.name) {
      const creatorName = createdBy.name.toLowerCase();
      if (user.name && creatorName === user.name.toLowerCase()) return true;
      if ((user as any).username && creatorName === String((user as any).username).toLowerCase()) {
        return true;
      }
    }
    return false;
  };

  const fetchProfiles = useCallback(async () => {
    try {
      setError(null);
      const data = await profileService.getProfiles(activeTab, searchQuery);
      setProfiles(data);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load profiles directory."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, searchQuery]);

  useEffect(() => {
    setLoading(true);
    fetchProfiles();
  }, [fetchProfiles]);

  useFocusEffect(
    useCallback(() => {
      fetchProfiles();
    }, [fetchProfiles])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchProfiles();
  };

  const handleDelete = async () => {
    if (!deletingProfile) return;
    try {
      setDeleteLoading(true);
      await profileService.deleteProfile(deletingProfile._id);
      setProfiles((prev) => prev.filter((p) => p._id !== deletingProfile._id));
      setDeletingProfile(null);
      Alert.alert("Success", "Profile deleted successfully.");
    } catch (err: any) {
      Alert.alert(
        "Delete Failed",
        err?.response?.data?.message || err?.message || "Could not delete profile."
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <ScreenWrapper
      title="Profiles Directory"
      showBack
      requiredPage="/profiles"
    >
      {/* Category Tabs (Fixed Single Row - No Scrolling) */}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: theme.headerBg,
          paddingHorizontal: 8,
          paddingVertical: 8,
          borderBottomWidth: 1,
          borderColor: theme.border,
          gap: 5,
        }}
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.type;
          const IconComp = tab.icon;
          return (
            <TouchableOpacity
              key={tab.type}
              activeOpacity={0.7}
              onPress={() => setActiveTab(tab.type)}
              style={{
                flex: isActive ? 1.25 : 0.9,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 8,
                paddingHorizontal: 4,
                borderRadius: 12,
                backgroundColor: isActive
                  ? "#2563EB"
                  : isDark
                  ? "#262626"
                  : "#FFFFFF",
                borderWidth: 1,
                borderColor: isActive
                  ? "#2563EB"
                  : isDark
                  ? "#333333"
                  : "#E2E8F0",
                gap: 4,
              }}
            >
              <IconComp
                size={13}
                color={isActive ? "#FFFFFF" : isDark ? "#94A3B8" : "#64748B"}
              />
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: isActive ? "700" : "600",
                  color: isActive ? "#FFFFFF" : isDark ? "#E2E8F0" : "#334155",
                }}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {tab.label}
              </Text>
              {isActive && (
                <View
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.22)",
                    paddingHorizontal: 5,
                    paddingVertical: 1,
                    borderRadius: 8,
                    minWidth: 18,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: "700", color: "#FFFFFF" }}>
                    {profiles.length}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Search Bar & Add Button Row */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 10,
          backgroundColor: theme.headerBg,
          borderBottomWidth: 1,
          borderColor: theme.border,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
            borderWidth: 1,
            borderColor: isDark ? "#2E2E33" : "#E2E8F0",
            borderRadius: 12,
            paddingHorizontal: 12,
            height: 44,
          }}
        >
          <Search size={16} color="#94A3B8" style={{ marginRight: 8 }} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by name, code, contact, GST..."
            placeholderTextColor="#94A3B8"
            style={{
              flex: 1,
              fontSize: 13,
              color: isDark ? "#FFFFFF" : "#0F172A",
              height: "100%",
            }}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")} style={{ padding: 4 }}>
              <X size={14} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>

        {canManage && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() =>
              router.push({
                pathname: "/profiles/form",
                params: { defaultType: activeTab },
              } as any)
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              backgroundColor: theme.primary,
              paddingHorizontal: 14,
              height: 44,
              borderRadius: 12,
            }}
          >
            <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#FFFFFF" }}>
              Add
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Profile List */}
      {loading ? (
        <Loader fullScreen message="Loading profiles..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Profiles"
          message={error}
          onRetry={() => {
            setLoading(true);
            fetchProfiles();
          }}
        />
      ) : (
        <FlatList
          data={profiles}
          keyExtractor={(item) => item._id}
          style={{ flex: 1, backgroundColor: isDark ? "#121212" : "#F8FAFC" }}
          contentContainerStyle={{ padding: 16, paddingBottom: 80 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.primary]}
              tintColor={theme.primary}
            />
          }
          renderItem={({ item, index }) => {
            const avatarStyle = getAvatarStyle(index);
            const initials = getInitials(item.name);
            const badgeStyle = getBadgeStyle(index);
            const codeLabel = item.code
              ? item.code.startsWith("SUB-") ||
                item.code.startsWith("SCR-") ||
                item.code.startsWith("SUP-")
                ? item.code
                : `Code: ${item.code}`
              : null;

            return (
              <Card
                className="mb-3"
                style={{
                  backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: isDark ? "#2E2E33" : "#E2E8F0",
                  padding: 16,
                  marginBottom: 12,
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: isDark ? 0 : 0.05,
                  shadowRadius: 8,
                  elevation: 2,
                }}
              >
                {/* Header with Avatar & Details */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    marginBottom: 10,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 8 }}>
                    {/* Squircle Avatar */}
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        backgroundColor: avatarStyle.bg,
                        alignItems: "center",
                        justifyContent: "center",
                        marginRight: 12,
                      }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: "800", color: "#FFFFFF" }}>
                        {initials}
                      </Text>
                    </View>

                    {/* Name & Code / Role / Location */}
                    <View style={{ flex: 1, justifyContent: "center" }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: "700",
                          color: isDark ? "#FFFFFF" : "#0F172A",
                          letterSpacing: -0.2,
                        }}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>

                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          flexWrap: "wrap",
                          marginTop: 4,
                          gap: 6,
                        }}
                      >
                        {codeLabel ? (
                          <View
                            style={{
                              backgroundColor: isDark ? "rgba(255,255,255,0.08)" : badgeStyle.bg,
                              borderWidth: 1,
                              borderColor: isDark ? "rgba(255,255,255,0.15)" : badgeStyle.border,
                              borderRadius: 6,
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: "700",
                                color: isDark ? "#FFFFFF" : badgeStyle.text,
                              }}
                            >
                              {codeLabel}
                            </Text>
                          </View>
                        ) : null}

                        {item.address ? (
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                            <MapPin size={11} color="#64748B" />
                            <Text
                              style={{ fontSize: 11, color: "#64748B", fontWeight: "500" }}
                              numberOfLines={1}
                            >
                              {item.address}
                            </Text>
                          </View>
                        ) : (
                          <Text style={{ fontSize: 11, color: isDark ? "#94A3B8" : "#64748B", fontWeight: "500" }}>
                            •{" "}
                            {activeTab === "Subcontractor"
                              ? "Subcontractor"
                              : activeTab === "ScrapDealer"
                              ? "Scrap Dealer"
                              : "Supplier"}
                          </Text>
                        )}
                      </View>
                    </View>
                  </View>

                  {/* Top Right Type Tag */}
                  <View
                    style={{
                      backgroundColor: isDark ? "rgba(99, 102, 241, 0.15)" : "#EEF2FF",
                      borderWidth: 1,
                      borderColor: isDark ? "rgba(99, 102, 241, 0.3)" : "#C7D2FE",
                      borderRadius: 6,
                      paddingHorizontal: 8,
                      paddingVertical: 2.5,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 9.5,
                        fontWeight: "800",
                        letterSpacing: 0.5,
                        color: "#4F46E5",
                      }}
                    >
                      {activeTab === "Subcontractor"
                        ? "SUBCONTRACTOR"
                        : activeTab === "ScrapDealer"
                        ? "SCRAP DEALER"
                        : "SUPPLIER"}
                    </Text>
                  </View>
                </View>

                {/* Inset Details Box (matching tool page specs box) */}
                {(item.contactPerson || item.contactPhone || item.contactEmail || item.gstNumber || item.panNumber || item.licenseNumber || (item.customFields && Object.keys(item.customFields).length > 0)) && (
                  <View
                    style={{
                      backgroundColor: isDark ? "#18181B" : "#F8FAFC",
                      borderRadius: 14,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      marginVertical: 4,
                      borderWidth: 1,
                      borderColor: isDark ? "#27272A" : "#E2E8F0",
                      gap: 8,
                    }}
                  >
                    {item.contactPerson ? (
                      <>
                        {/* Key Person Header */}
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                              flex: 1,
                              marginRight: 6,
                            }}
                          >
                            <View
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: 3,
                                backgroundColor: "#6366F1",
                              }}
                            />
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: "700",
                                color: isDark ? "#F1F5F9" : "#0F172A",
                              }}
                              numberOfLines={1}
                            >
                              {item.contactPerson}{" "}
                              {item.contactDesignation
                                ? `(${item.contactDesignation})`
                                : ""}
                            </Text>
                          </View>
                          <Text
                            style={{
                              fontSize: 9,
                              fontWeight: "800",
                              letterSpacing: 0.6,
                              color: "#94A3B8",
                            }}
                          >
                            KEY PERSON
                          </Text>
                        </View>

                        {/* Dual Contact Pills */}
                        {(item.contactPhone || item.contactEmail) && (
                          <View style={{ flexDirection: "row", gap: 6, marginTop: 2 }}>
                            {item.contactPhone ? (
                              <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => Linking.openURL(`tel:${item.contactPhone}`)}
                                style={{
                                  flex: 1,
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 6,
                                  backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                                  borderWidth: 1,
                                  borderColor: isDark ? "#27272A" : "#E2E8F0",
                                  borderRadius: 8,
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                }}
                              >
                                <Phone size={12} color="#059669" />
                                <Text
                                  style={{
                                    fontSize: 11,
                                    fontWeight: "600",
                                    color: isDark ? "#F1F5F9" : "#0F172A",
                                    flex: 1,
                                  }}
                                  numberOfLines={1}
                                >
                                  {item.contactPhone}
                                </Text>
                              </TouchableOpacity>
                            ) : null}

                            {item.contactEmail ? (
                              <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => Linking.openURL(`mailto:${item.contactEmail}`)}
                                style={{
                                  flex: 1,
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 6,
                                  backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                                  borderWidth: 1,
                                  borderColor: isDark ? "#27272A" : "#E2E8F0",
                                  borderRadius: 8,
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                }}
                              >
                                <Mail size={12} color="#2563EB" />
                                <Text
                                  style={{
                                    fontSize: 11,
                                    fontWeight: "600",
                                    color: isDark ? "#F1F5F9" : "#0F172A",
                                    flex: 1,
                                  }}
                                  numberOfLines={1}
                                >
                                  {item.contactEmail}
                                </Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        )}
                      </>
                    ) : (
                      /* Simple Contact Row */
                      (item.contactPhone || item.contactEmail) && (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          {item.contactPhone ? (
                            <TouchableOpacity
                              activeOpacity={0.7}
                              onPress={() => Linking.openURL(`tel:${item.contactPhone}`)}
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 6,
                                backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                                borderWidth: 1,
                                borderColor: isDark ? "#27272A" : "#E2E8F0",
                                borderRadius: 8,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                              }}
                            >
                              <Phone size={12} color="#059669" />
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: "600",
                                  color: isDark ? "#F1F5F9" : "#1E293B",
                                }}
                              >
                                {item.contactPhone}
                              </Text>
                            </TouchableOpacity>
                          ) : null}

                          {item.contactEmail ? (
                            <TouchableOpacity
                              activeOpacity={0.7}
                              onPress={() => Linking.openURL(`mailto:${item.contactEmail}`)}
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 6,
                                backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                                borderWidth: 1,
                                borderColor: isDark ? "#27272A" : "#E2E8F0",
                                borderRadius: 8,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                              }}
                            >
                              <Mail size={12} color="#2563EB" />
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: "600",
                                  color: isDark ? "#F1F5F9" : "#1E293B",
                                }}
                              >
                                {item.contactEmail}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      )
                    )}

                    {/* Compliance & Registrations */}
                    {(item.gstNumber || item.panNumber || item.licenseNumber) ? (
                      <View style={{ marginTop: 2 }}>
                        <Text
                          style={{
                            fontSize: 9,
                            fontWeight: "800",
                            letterSpacing: 0.6,
                            color: "#94A3B8",
                            marginBottom: 4,
                          }}
                        >
                          COMPLIANCE & REGISTRATIONS
                        </Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          {item.gstNumber ? (
                            <View
                              style={{
                                backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                                borderWidth: 1,
                                borderColor: isDark ? "#27272A" : "#E2E8F0",
                                borderRadius: 6,
                                paddingHorizontal: 7,
                                paddingVertical: 3,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <Text style={{ fontSize: 10, color: "#64748B", fontWeight: "600" }}>
                                GSTIN
                              </Text>
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: "700",
                                  color: isDark ? "#FFFFFF" : "#0F172A",
                                }}
                              >
                                {item.gstNumber}
                              </Text>
                            </View>
                          ) : null}

                          {item.panNumber ? (
                            <View
                              style={{
                                backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                                borderWidth: 1,
                                borderColor: isDark ? "#27272A" : "#E2E8F0",
                                borderRadius: 6,
                                paddingHorizontal: 7,
                                paddingVertical: 3,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <Text style={{ fontSize: 10, color: "#64748B", fontWeight: "600" }}>
                                PAN
                              </Text>
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: "700",
                                  color: isDark ? "#FFFFFF" : "#0F172A",
                                }}
                              >
                                {item.panNumber}
                              </Text>
                            </View>
                          ) : null}

                          {item.licenseNumber ? (
                            <View
                              style={{
                                backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
                                borderWidth: 1,
                                borderColor: isDark ? "#27272A" : "#E2E8F0",
                                borderRadius: 6,
                                paddingHorizontal: 7,
                                paddingVertical: 3,
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <Text style={{ fontSize: 10, color: "#64748B", fontWeight: "600" }}>
                                License
                              </Text>
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: "700",
                                  color: isDark ? "#FFFFFF" : "#0F172A",
                                }}
                              >
                                {item.licenseNumber}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    ) : null}

                    {/* Custom Fields */}
                    {item.customFields &&
                      typeof item.customFields === "object" &&
                      Object.entries(item.customFields).some(
                        ([_, v]) => v && String(v).trim()
                      ) && (
                        <View
                          style={{
                            flexDirection: "row",
                            flexWrap: "wrap",
                            gap: 6,
                            marginTop: 2,
                          }}
                        >
                          {Object.entries(item.customFields).map(([k, v]) => {
                            if (
                              v === undefined ||
                              v === null ||
                              String(v).trim() === ""
                            )
                              return null;
                            return (
                              <View
                                key={k}
                                style={{
                                  backgroundColor: isDark
                                    ? "rgba(99, 102, 241, 0.15)"
                                    : "#EEF2FF",
                                  paddingHorizontal: 7,
                                  paddingVertical: 2.5,
                                  borderRadius: 6,
                                  borderWidth: 1,
                                  borderColor: isDark
                                    ? "rgba(99, 102, 241, 0.3)"
                                    : "#C7D2FE",
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10,
                                    fontWeight: "600",
                                    color: isDark ? "#A5B4FC" : "#4338CA",
                                  }}
                                >
                                  {k}: {String(v)}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      )}
                  </View>
                )}

                {/* Action Footer (matching tool card bottom row) */}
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
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Building2 size={13} color={isDark ? "#94A3B8" : "#64748B"} />
                    <Text
                      style={{
                        fontSize: 12,
                        color: isDark ? "#94A3B8" : "#64748B",
                        fontWeight: "500",
                      }}
                    >
                      {activeTab === "Subcontractor"
                        ? "Subcontractor Profile"
                        : activeTab === "ScrapDealer"
                        ? "Scrap Dealer Profile"
                        : "Supplier Profile"}
                    </Text>
                  </View>

                  {canManage && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() =>
                          router.push({
                            pathname: "/profiles/form",
                            params: { id: item._id },
                          } as any)
                        }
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
                        <Edit2 size={12} color="#4F46E5" />
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color: "#4F46E5",
                          }}
                        >
                          Edit
                        </Text>
                      </TouchableOpacity>

                      {canDeleteProfile(item) && (
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => setDeletingProfile(item)}
                          style={{
                            width: 32,
                            height: 32,
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: 10,
                            backgroundColor: isDark
                              ? "rgba(239, 68, 68, 0.15)"
                              : "#FEF2F2",
                            borderWidth: 1,
                            borderColor: isDark
                              ? "rgba(239, 68, 68, 0.3)"
                              : "#FECACA",
                          }}
                        >
                          <Trash2 size={13} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              title={`No ${activeTab}s Found`}
              description={
                searchQuery
                  ? "No profiles match your search."
                  : `No ${activeTab} profiles have been registered yet.`
              }
              actionTitle={canManage ? `Register ${activeTab}` : undefined}
              onAction={
                canManage
                  ? () =>
                      router.push({
                        pathname: "/profiles/form",
                        params: { defaultType: activeTab },
                      } as any)
                  : undefined
              }
            />
          }
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmationDialog
        visible={!!deletingProfile}
        title="Delete Profile"
        message={`Are you sure you want to delete profile "${deletingProfile?.name}"?`}
        confirmText="Delete"
        destructive
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeletingProfile(null)}
      />
    </ScreenWrapper>
  );
}
