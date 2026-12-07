import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import {
  Search,
  X,
  SlidersHorizontal,
  Calendar,
  RotateCcw,
  Check,
} from "lucide-react-native";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { useAppTheme } from "@/context/ThemeContext";
import { challanService } from "@/features/challans/services/challanService";
import { ChallanRecord } from "@/features/challans/types";
import { ChallanCard } from "@/features/challans/components/ChallanCard";
import { Loader } from "@/components/ui/Loader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Modal } from "@/components/ui/Modal";
import { InlineCalendarPicker } from "@/components/ui/InlineCalendarPicker";
import { useAuthStore } from "@/features/auth/store/authStore";

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getRecordDateString(challan: ChallanRecord): string | null {
  const raw = challan.challanDate || challan.createdAt;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function formatReadableDate(dateStr: string): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthLabel = months[Number(m) - 1];
  if (!y || !monthLabel || !d) return dateStr;
  return `${d} ${monthLabel} ${y}`;
}

export default function ChallanHistoryScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme, isDark } = useAppTheme();

  const [challans, setChallans] = useState<ChallanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search & Applied Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [vendorFilter, setVendorFilter] = useState("All");
  const [storeFilter, setStoreFilter] = useState("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Filter Modal & Draft State
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [draftType, setDraftType] = useState("All");
  const [draftStatus, setDraftStatus] = useState("All");
  const [draftVendor, setDraftVendor] = useState("All");
  const [draftStore, setDraftStore] = useState("All");
  const [draftStartDate, setDraftStartDate] = useState("");
  const [draftEndDate, setDraftEndDate] = useState("");
  const [activeDatePicker, setActiveDatePicker] = useState<"start" | "end" | null>(null);

  const canCreate =
    user?.role === "Admin" || user?.role === "Manager" || user?.role === "Engineer";

  const fetchChallans = useCallback(async () => {
    try {
      setError(null);
      const data = await challanService.getChallans();
      setChallans(data);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load challans log."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchChallans();
  }, [fetchChallans]);

  useFocusEffect(
    useCallback(() => {
      fetchChallans();
    }, [fetchChallans])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchChallans();
  };

  const typeOptions = [
    { key: "All", label: "All" },
    { key: "Delivery", label: "Delivery" },
    { key: "Return", label: "Return" },
    { key: "Transfer", label: "Store Transfer" },
    { key: "Scrap", label: "Scrap" },
  ];

  const vendorOptions = useMemo(() => {
    const names = new Set<string>();
    challans.forEach((c) => {
      const name = c.vendor?.name || c.subcontractorName;
      if (name && name.trim()) names.add(name.trim());
    });
    return ["All", ...Array.from(names).sort((a, b) => a.localeCompare(b))];
  }, [challans]);

  const storeOptions = useMemo(() => {
    const names = new Set<string>();
    challans.forEach((c) => {
      const name =
        c.storeName || (typeof c.store === "object" ? c.store?.name : "");
      if (name && name.trim()) names.add(name.trim());
    });
    return ["All", ...Array.from(names).sort((a, b) => a.localeCompare(b))];
  }, [challans]);

  const statusOptions = ["All", "Active", "Completed", "Cancelled"];

  const activeFilterCount =
    (typeFilter !== "All" ? 1 : 0) +
    (statusFilter !== "All" ? 1 : 0) +
    (vendorFilter !== "All" ? 1 : 0) +
    (storeFilter !== "All" ? 1 : 0) +
    (startDate || endDate ? 1 : 0);

  const openFilterModal = () => {
    setDraftType(typeFilter);
    setDraftStatus(statusFilter);
    setDraftVendor(vendorFilter);
    setDraftStore(storeFilter);
    setDraftStartDate(startDate);
    setDraftEndDate(endDate);
    setActiveDatePicker(null);
    setFilterModalVisible(true);
  };

  const applyFilters = () => {
    setTypeFilter(draftType);
    setStatusFilter(draftStatus);
    setVendorFilter(draftVendor);
    setStoreFilter(draftStore);
    setStartDate(draftStartDate);
    setEndDate(draftEndDate);
    setActiveDatePicker(null);
    setFilterModalVisible(false);
  };

  const resetDraftFilters = () => {
    setDraftType("All");
    setDraftStatus("All");
    setDraftVendor("All");
    setDraftStore("All");
    setDraftStartDate("");
    setDraftEndDate("");
    setActiveDatePicker(null);
  };

  const clearAllFilters = () => {
    setSearchQuery("");
    setTypeFilter("All");
    setStatusFilter("All");
    setVendorFilter("All");
    setStoreFilter("All");
    setStartDate("");
    setEndDate("");
  };

  const applyDatePreset = (preset: "all" | "today" | "month" | "30d") => {
    const now = new Date();
    setActiveDatePicker(null);
    if (preset === "all") {
      setDraftStartDate("");
      setDraftEndDate("");
    } else if (preset === "today") {
      const today = formatLocalDate(now);
      setDraftStartDate(today);
      setDraftEndDate(today);
    } else if (preset === "month") {
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setDraftStartDate(formatLocalDate(firstOfMonth));
      setDraftEndDate(formatLocalDate(now));
    } else if (preset === "30d") {
      const thirtyAgo = new Date(now);
      thirtyAgo.setDate(now.getDate() - 30);
      setDraftStartDate(formatLocalDate(thirtyAgo));
      setDraftEndDate(formatLocalDate(now));
    }
  };

  const filteredChallans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return challans.filter((c) => {
      const vendorLabel = (c.vendor?.name || c.subcontractorName || "").trim();
      const storeLabel = (
        c.storeName ||
        (typeof c.store === "object" ? c.store?.name : "") ||
        ""
      ).trim();

      const matchesSearch =
        q === "" ||
        c.challanNumber?.toLowerCase().includes(q) ||
        vendorLabel.toLowerCase().includes(q) ||
        storeLabel.toLowerCase().includes(q) ||
        c.siteCode?.toLowerCase().includes(q) ||
        c.vendor?.vendorCode?.toLowerCase().includes(q) ||
        c.workFrontLocation?.toLowerCase().includes(q);

      let matchesType = true;
      if (typeFilter === "Delivery") {
        matchesType =
          !c.isScrapDC &&
          (c.challanType?.toLowerCase() === "delivery" ||
            c.type?.toLowerCase() === "delivery" ||
            (!c.challanType && c.challanNumber?.toLowerCase().startsWith("dc")));
      } else if (typeFilter === "Return") {
        matchesType =
          c.challanType?.toLowerCase() === "return" ||
          c.type?.toLowerCase() === "return" ||
          c.challanNumber?.toLowerCase().startsWith("rc");
      } else if (typeFilter === "Transfer") {
        matchesType =
          c.challanType?.toLowerCase() === "transfer" ||
          c.type?.toLowerCase() === "transfer" ||
          c.challanNumber?.toLowerCase().startsWith("stc") ||
          c.challanNumber?.toLowerCase().startsWith("tc");
      } else if (typeFilter === "Scrap") {
        matchesType =
          c.challanType?.toLowerCase() === "scrap" ||
          c.type?.toLowerCase() === "scrap" ||
          c.isScrapDC === true ||
          c.challanNumber?.toLowerCase().startsWith("sdc") ||
          c.challanNumber?.toLowerCase().startsWith("sc");
      }

      const normalizedStatus = (c.status || "").toLowerCase();
      let matchesStatus = true;
      if (statusFilter === "Completed") {
        matchesStatus =
          normalizedStatus === "completed" ||
          normalizedStatus === "returned" ||
          normalizedStatus === "closed";
      } else if (statusFilter === "Cancelled") {
        matchesStatus = normalizedStatus === "cancelled";
      } else if (statusFilter === "Active") {
        matchesStatus =
          normalizedStatus !== "completed" &&
          normalizedStatus !== "returned" &&
          normalizedStatus !== "closed" &&
          normalizedStatus !== "cancelled";
      }

      const matchesVendor =
        vendorFilter === "All" ||
        vendorLabel.toLowerCase() === vendorFilter.toLowerCase();

      const matchesStore =
        storeFilter === "All" ||
        storeLabel.toLowerCase() === storeFilter.toLowerCase();

      let matchesDate = true;
      if (startDate || endDate) {
        const recordDate = getRecordDateString(c);
        if (!recordDate) {
          matchesDate = false;
        } else {
          if (startDate && recordDate < startDate) matchesDate = false;
          if (endDate && recordDate > endDate) matchesDate = false;
        }
      }

      return (
        matchesSearch &&
        matchesType &&
        matchesStatus &&
        matchesVendor &&
        matchesStore &&
        matchesDate
      );
    });
  }, [challans, searchQuery, typeFilter, statusFilter, vendorFilter, storeFilter, startDate, endDate]);

  return (
    <ScreenWrapper
      title="Challan Register"
      subtitle={
        filteredChallans.length === challans.length
          ? `${challans.length} Movement Records`
          : `${filteredChallans.length} of ${challans.length} Records`
      }
      showBack={true}
      onBack={() => router.push("/(tabs)/projects")}
      requiredPage="/challans"
    >
      {/* Search Bar & Filter Button Row */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 8,
          backgroundColor: theme.headerBg,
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
            height: 42,
          }}
        >
          <Search size={16} color="#94A3B8" style={{ marginRight: 8 }} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by challan #, vendor, project..."
            placeholderTextColor="#94A3B8"
            style={{
              flex: 1,
              fontSize: 12.5,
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

        <TouchableOpacity
          onPress={openFilterModal}
          activeOpacity={0.75}
          style={{
            height: 42,
            paddingHorizontal: 12,
            borderRadius: 12,
            backgroundColor:
              activeFilterCount > 0
                ? "#2563EB"
                : isDark
                ? "#1E1E1E"
                : "#FFFFFF",
            borderWidth: 1,
            borderColor:
              activeFilterCount > 0
                ? "#2563EB"
                : isDark
                ? "#2E2E33"
                : "#E2E8F0",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
          }}
        >
          <SlidersHorizontal
            size={15}
            color={
              activeFilterCount > 0
                ? "#FFFFFF"
                : isDark
                ? "#E2E8F0"
                : "#334155"
            }
          />
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: "600",
              color:
                activeFilterCount > 0
                  ? "#FFFFFF"
                  : isDark
                  ? "#E2E8F0"
                  : "#334155",
            }}
          >
            Filters
          </Text>
          {activeFilterCount > 0 && (
            <View
              style={{
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: "rgba(255,255,255,0.22)",
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 5,
              }}
            >
              <Text style={{ fontSize: 10, fontWeight: "800", color: "#FFFFFF" }}>
                {activeFilterCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Filter Pills Row */}
      <View
        style={{
          backgroundColor: theme.headerBg,
          paddingBottom: 10,
          borderBottomWidth: 1,
          borderColor: theme.border,
        }}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            flexDirection: "row",
            gap: 8,
            paddingHorizontal: 16,
            alignItems: "center",
          }}
        >
          {typeOptions.map((t) => {
            const isSelected = typeFilter === t.key;
            const count = t.key === "All" ? challans.length : undefined;
            const label = count !== undefined ? `${t.label} (${count})` : t.label;

            return (
              <TouchableOpacity
                key={t.key}
                activeOpacity={0.7}
                onPress={() => setTypeFilter(t.key)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 6.5,
                  borderRadius: 20,
                  backgroundColor: isSelected
                    ? "#2563EB"
                    : isDark
                    ? "#262626"
                    : "#FFFFFF",
                  borderWidth: 1,
                  borderColor: isSelected
                    ? "#2563EB"
                    : isDark
                    ? "#333333"
                    : "#E2E8F0",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: isSelected ? "700" : "600",
                    color: isSelected
                      ? "#FFFFFF"
                      : isDark
                      ? "#94A3B8"
                      : "#64748B",
                  }}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Challans List */}
      {loading ? (
        <Loader fullScreen message="Loading challans registry..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Challans"
          message={error}
          onRetry={() => {
            setLoading(true);
            fetchChallans();
          }}
        />
      ) : (
        <FlatList
          data={filteredChallans}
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
          renderItem={({ item }) => (
            <ChallanCard
              challan={item}
              onPress={() => router.push(`/challans/${item._id}` as any)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title="No Challans Found"
              description={
                searchQuery || activeFilterCount > 0
                  ? "No challan records match your active search or filters."
                  : "No delivery or return challans registered yet."
              }
              actionTitle={
                searchQuery || activeFilterCount > 0 ? "Clear Filters" : undefined
              }
              onAction={clearAllFilters}
            />
          }
        />
      )}

      {/* Challan Filter Modal */}
      <Modal
        visible={filterModalVisible}
        onClose={() => {
          setActiveDatePicker(null);
          setFilterModalVisible(false);
        }}
        title="Filter Challan Register"
      >
        <ScrollView
          style={{ maxHeight: 540 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Date Range */}
          <Text
            style={{
              fontSize: 11,
              fontWeight: "700",
              color: theme.textMuted,
              letterSpacing: 0.6,
              marginBottom: 8,
            }}
          >
            TIMEFRAME / DATE RANGE
          </Text>

          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 12,
            }}
          >
            {(() => {
              const now = new Date();
              const todayStr = formatLocalDate(now);
              const monthStartStr = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1));
              const thirtyAgoDate = new Date(now);
              thirtyAgoDate.setDate(now.getDate() - 30);
              const thirtyAgoStr = formatLocalDate(thirtyAgoDate);

              return [
                { key: "all" as const, label: "All Time", active: !draftStartDate && !draftEndDate },
                { key: "today" as const, label: "Today", active: draftStartDate === todayStr && draftEndDate === todayStr },
                { key: "month" as const, label: "This Month", active: draftStartDate === monthStartStr && draftEndDate === todayStr },
                { key: "30d" as const, label: "Last 30 Days", active: draftStartDate === thirtyAgoStr && draftEndDate === todayStr },
              ];
            })().map((preset) => (
              <TouchableOpacity
                key={preset.key}
                activeOpacity={0.75}
                onPress={() => applyDatePreset(preset.key)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: preset.active
                    ? "#2563EB"
                    : isDark
                    ? "#1E1E1E"
                    : "#F1F5F9",
                  borderWidth: 1,
                  borderColor: preset.active ? "#2563EB" : theme.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: preset.active ? "#FFFFFF" : theme.text,
                  }}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: "row", gap: 10, marginBottom: activeDatePicker ? 12 : 18 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 4 }}>
                From Date
              </Text>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() =>
                  setActiveDatePicker(activeDatePicker === "start" ? null : "start")
                }
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 12,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: isDark ? "#1E1E1E" : "#F8FAFC",
                  borderWidth: 1,
                  borderColor:
                    activeDatePicker === "start" ? "#2563EB" : theme.border,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Calendar
                    size={14}
                    color={draftStartDate ? "#2563EB" : theme.textMuted}
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      color: draftStartDate ? theme.text : theme.textMuted,
                    }}
                  >
                    {draftStartDate ? formatReadableDate(draftStartDate) : "Select date"}
                  </Text>
                </View>
                {Boolean(draftStartDate) && (
                  <TouchableOpacity
                    onPress={() => setDraftStartDate("")}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={13} color={theme.textMuted} />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 4 }}>
                To Date
              </Text>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() =>
                  setActiveDatePicker(activeDatePicker === "end" ? null : "end")
                }
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 12,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: isDark ? "#1E1E1E" : "#F8FAFC",
                  borderWidth: 1,
                  borderColor:
                    activeDatePicker === "end" ? "#2563EB" : theme.border,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Calendar
                    size={14}
                    color={draftEndDate ? "#2563EB" : theme.textMuted}
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      color: draftEndDate ? theme.text : theme.textMuted,
                    }}
                  >
                    {draftEndDate ? formatReadableDate(draftEndDate) : "Select date"}
                  </Text>
                </View>
                {Boolean(draftEndDate) && (
                  <TouchableOpacity
                    onPress={() => setDraftEndDate("")}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={13} color={theme.textMuted} />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {activeDatePicker !== null && (
            <View style={{ marginBottom: 18 }}>
              <InlineCalendarPicker
                title={activeDatePicker === "start" ? "From Date" : "To Date"}
                selectedDate={
                  activeDatePicker === "start" ? draftStartDate : draftEndDate
                }
                minDate={activeDatePicker === "end" ? draftStartDate || undefined : undefined}
                highlightDate={
                  activeDatePicker === "start"
                    ? draftEndDate || undefined
                    : draftStartDate || undefined
                }
                accentColor="#2563EB"
                onSelectDate={(dateStr) => {
                  if (activeDatePicker === "start") {
                    setDraftStartDate(dateStr);
                    if (draftEndDate && dateStr > draftEndDate) {
                      setDraftEndDate(dateStr);
                    }
                  } else {
                    setDraftEndDate(dateStr);
                    if (draftStartDate && dateStr < draftStartDate) {
                      setDraftStartDate(dateStr);
                    }
                  }
                  setActiveDatePicker(null);
                }}
                onClose={() => setActiveDatePicker(null)}
              />
            </View>
          )}

          {/* Challan Type */}
          <Text
            style={{
              fontSize: 11,
              fontWeight: "700",
              color: theme.textMuted,
              letterSpacing: 0.6,
              marginBottom: 8,
            }}
          >
            CHALLAN TYPE
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 18,
            }}
          >
            {typeOptions.map((t) => {
              const selected = draftType === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  activeOpacity={0.75}
                  onPress={() => setDraftType(t.key)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 10,
                    backgroundColor: selected
                      ? "#2563EB"
                      : isDark
                      ? "#1E1E1E"
                      : "#F1F5F9",
                    borderWidth: 1,
                    borderColor: selected ? "#2563EB" : theme.border,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: selected ? "#FFFFFF" : theme.text,
                    }}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Challan Status */}
          <Text
            style={{
              fontSize: 11,
              fontWeight: "700",
              color: theme.textMuted,
              letterSpacing: 0.6,
              marginBottom: 8,
            }}
          >
            STATUS
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 18,
            }}
          >
            {statusOptions.map((st) => {
              const selected = draftStatus === st;
              return (
                <TouchableOpacity
                  key={st}
                  activeOpacity={0.75}
                  onPress={() => setDraftStatus(st)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 10,
                    backgroundColor: selected
                      ? "#2563EB"
                      : isDark
                      ? "#1E1E1E"
                      : "#F1F5F9",
                    borderWidth: 1,
                    borderColor: selected ? "#2563EB" : theme.border,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: selected ? "#FFFFFF" : theme.text,
                    }}
                  >
                    {st}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Vendor / Subcontractor */}
          {vendorOptions.length > 1 && (
            <>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: theme.textMuted,
                  letterSpacing: 0.6,
                  marginBottom: 8,
                }}
              >
                VENDOR / SUBCONTRACTOR
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 18,
                }}
              >
                {vendorOptions.map((v) => {
                  const selected = draftVendor === v;
                  return (
                    <TouchableOpacity
                      key={v}
                      activeOpacity={0.75}
                      onPress={() => setDraftVendor(v)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 10,
                        backgroundColor: selected
                          ? "#2563EB"
                          : isDark
                          ? "#1E1E1E"
                          : "#F1F5F9",
                        borderWidth: 1,
                        borderColor: selected ? "#2563EB" : theme.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: selected ? "#FFFFFF" : theme.text,
                        }}
                      >
                        {v === "All" ? "All Vendors" : v}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {/* Store / Hub */}
          {storeOptions.length > 1 && (
            <>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: theme.textMuted,
                  letterSpacing: 0.6,
                  marginBottom: 8,
                }}
              >
                STORE / HUB
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 18,
                }}
              >
                {storeOptions.map((s) => {
                  const selected = draftStore === s;
                  return (
                    <TouchableOpacity
                      key={s}
                      activeOpacity={0.75}
                      onPress={() => setDraftStore(s)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 10,
                        backgroundColor: selected
                          ? "#2563EB"
                          : isDark
                          ? "#1E1E1E"
                          : "#F1F5F9",
                        borderWidth: 1,
                        borderColor: selected ? "#2563EB" : theme.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: selected ? "#FFFFFF" : theme.text,
                        }}
                      >
                        {s === "All" ? "All Stores" : s}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>

        {/* Modal Footer */}
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: theme.border,
            marginTop: 4,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={resetDraftFilters}
            style={{
              flex: 1,
              height: 42,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.border,
              backgroundColor: isDark ? "#1E1E1E" : "#F8FAFC",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <RotateCcw size={14} color={theme.text} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: theme.text }}>
              Reset
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={applyFilters}
            style={{
              flex: 2,
              height: 42,
              borderRadius: 12,
              backgroundColor: "#2563EB",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <Check size={15} color="#FFFFFF" />
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
              Apply Filters
            </Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
