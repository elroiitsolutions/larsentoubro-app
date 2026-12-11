import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TouchableOpacity, ScrollView, TextInput } from "react-native";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import { Modal } from "@/components/ui/Modal";
import { InlineCalendarPicker } from "@/components/ui/InlineCalendarPicker";
import { useAppTheme } from "@/context/ThemeContext";
import { toolService } from "../services/toolService";

export interface ToolFilterState {
  status: string;
  printStatus?: string;
  expiryStatus?: string;
  startDate?: string;
  endDate?: string;
  category: string;
  validation: string;
  makeYear: string;
  toolCode?: string;
  toolId?: string;
  capacity?: string;
  safeWorkingLoad?: string;
  metalType?: string;
  toolVariant?: string;
  purchaserName?: string;
  supplierCode?: string;
  jobCode?: string;
  remarks?: string;
}

interface ToolAdvancedFilterModalProps {
  visible: boolean;
  onClose: () => void;
  filters: ToolFilterState;
  onApply: (filters: ToolFilterState) => void;
  storeId?: string;
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatReadableDate(dateStr: string): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const monthLabel = months[Number(m) - 1];
  if (!y || !monthLabel || !d) return dateStr;
  return `${d} ${monthLabel} ${y}`;
}

const EXPIRY_STATUS_OPTIONS = [
  { key: "All", label: "All" },
  { key: "valid", label: "Valid" },
  { key: "expiring_soon", label: "Expiring Soon" },
  { key: "expired", label: "Expired" },
];

export const ToolAdvancedFilterModal: React.FC<ToolAdvancedFilterModalProps> = ({
  visible,
  onClose,
  filters,
  onApply,
  storeId,
}) => {
  const { theme, isDark } = useAppTheme();

  const [localFilters, setLocalFilters] = useState<ToolFilterState>(filters);
  const [categories, setCategories] = useState<string[]>([]);
  const [validations, setValidations] = useState<string[]>([]);
  const [makeYears, setMakeYears] = useState<string[]>([]);
  const [showDeepFilters, setShowDeepFilters] = useState(false);
  const [activeDatePicker, setActiveDatePicker] = useState<"start" | "end" | null>(
    null
  );

  useEffect(() => {
    if (visible) {
      setLocalFilters({
        ...filters,
        startDate: filters.startDate || "",
        endDate: filters.endDate || "",
        expiryStatus: filters.expiryStatus || "All",
        printStatus: filters.printStatus || "All",
      });
      setActiveDatePicker(null);
      loadOptions();
    }
  }, [visible, filters]);

  const loadOptions = async () => {
    try {
      const opts = await toolService.getToolFilterOptions(storeId);

      const cats = opts.categories || [
        "Rigging & Lifting",
        "Hydraulic Tools",
        "Pneumatic Equipment",
        "Electrical & Power",
        "Measuring & Testing",
        "Safety & PPE",
        "General Machinery",
      ];
      setCategories(cats.filter(Boolean));

      const rawVals = (
        opts.validationOptions ||
        opts.validityPeriods || ["1 Year", "2 Years", "3 Years", "5 Years"]
      ).filter(Boolean);

      const normalizedVals = Array.from(
        new Set(
          rawVals.map((v) => {
            const str = String(v).trim();
            if (str.toLowerCase().includes("year")) return str;
            return `${str} Year${str === "1" ? "" : "s"}`;
          })
        )
      );
      setValidations(normalizedVals);

      if (opts.makeYears) {
        setMakeYears(opts.makeYears.filter(Boolean));
      }
    } catch (e) {
      console.warn("Failed to load filter options", e);
    }
  };

  const statusList = ["All", "Available", "Moving", "Missing", "Repair"];
  const printStatusList = ["All", "Printed", "Not Printed"];

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (localFilters.status && localFilters.status !== "All") count++;
    if (localFilters.printStatus && localFilters.printStatus !== "All") count++;
    if (localFilters.expiryStatus && localFilters.expiryStatus !== "All") count++;
    if (localFilters.startDate || localFilters.endDate) count++;
    if (localFilters.category && localFilters.category !== "All") count++;
    if (localFilters.validation && localFilters.validation !== "All") count++;
    if (localFilters.makeYear && localFilters.makeYear !== "All") count++;
    const deepKeys: (keyof ToolFilterState)[] = [
      "toolCode",
      "toolId",
      "capacity",
      "safeWorkingLoad",
      "metalType",
      "toolVariant",
      "purchaserName",
      "supplierCode",
      "jobCode",
      "remarks",
    ];
    for (const k of deepKeys) {
      if (localFilters[k] && String(localFilters[k]).trim() !== "") {
        count++;
      }
    }
    return count;
  }, [localFilters]);

  const resetDraftFilters = () => {
    setLocalFilters({
      status: "All",
      printStatus: "All",
      expiryStatus: "All",
      startDate: "",
      endDate: "",
      category: "All",
      validation: "All",
      makeYear: "All",
      toolCode: "",
      toolId: "",
      capacity: "",
      safeWorkingLoad: "",
      metalType: "",
      toolVariant: "",
      purchaserName: "",
      supplierCode: "",
      jobCode: "",
      remarks: "",
    });
    setActiveDatePicker(null);
  };

  const handleApply = () => {
    setActiveDatePicker(null);
    onApply(localFilters);
    onClose();
  };

  const applyDatePreset = (preset: "all" | "today" | "month" | "30d") => {
    const now = new Date();
    setActiveDatePicker(null);
    if (preset === "all") {
      setLocalFilters((prev) => ({ ...prev, startDate: "", endDate: "" }));
    } else if (preset === "today") {
      const today = formatLocalDate(now);
      setLocalFilters((prev) => ({ ...prev, startDate: today, endDate: today }));
    } else if (preset === "month") {
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setLocalFilters((prev) => ({
        ...prev,
        startDate: formatLocalDate(firstOfMonth),
        endDate: formatLocalDate(now),
      }));
    } else if (preset === "30d") {
      const thirtyAgo = new Date(now);
      thirtyAgo.setDate(now.getDate() - 30);
      setLocalFilters((prev) => ({
        ...prev,
        startDate: formatLocalDate(thirtyAgo),
        endDate: formatLocalDate(now),
      }));
    }
  };

  const updateField = (key: keyof ToolFilterState, value: string) => {
    setLocalFilters((prev) => ({ ...prev, [key]: value }));
  };

  const renderChipGroup = (
    title: string,
    currentValue: string,
    options: { key: string; label: string }[],
    onSelect: (val: string) => void
  ) => (
    <View style={{ marginBottom: 18 }}>
      <Text
        style={{
          fontSize: 11,
          fontWeight: "700",
          color: theme.textMuted,
          letterSpacing: 0.6,
          marginBottom: 8,
        }}
      >
        {title}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((opt) => {
          const selected = currentValue === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              activeOpacity={0.75}
              onPress={() => onSelect(opt.key)}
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
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const renderDeepInputField = (
    label: string,
    field: keyof ToolFilterState,
    placeholder: string
  ) => {
    const value = localFilters[field] || "";
    return (
      <View style={{ marginBottom: 12 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 4,
          }}
        >
          <Text style={{ fontSize: 11, color: theme.textMuted }}>{label}</Text>
          {String(value).trim() !== "" && (
            <TouchableOpacity onPress={() => updateField(field, "")}>
              <Text style={{ fontSize: 10, color: "#2563EB", fontWeight: "700" }}>
                Clear
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <TextInput
          value={String(value)}
          onChangeText={(txt) => updateField(field, txt)}
          placeholder={placeholder}
          placeholderTextColor={theme.textMuted}
          style={{
            fontSize: 12,
            height: 40,
            backgroundColor: isDark ? "#1E1E1E" : "#F8FAFC",
            color: theme.text,
            paddingHorizontal: 12,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: String(value).trim() ? "#2563EB" : theme.border,
          }}
        />
      </View>
    );
  };

  const modalTitle =
    activeFilterCount > 0 ? `Filter Tools (${activeFilterCount})` : "Filter Tools";

  return (
    <Modal
      visible={visible}
      onClose={() => {
        setActiveDatePicker(null);
        onClose();
      }}
      title={modalTitle}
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
            const monthStartStr = formatLocalDate(
              new Date(now.getFullYear(), now.getMonth(), 1)
            );
            const thirtyAgoDate = new Date(now);
            thirtyAgoDate.setDate(now.getDate() - 30);
            const thirtyAgoStr = formatLocalDate(thirtyAgoDate);
            const s = localFilters.startDate || "";
            const e = localFilters.endDate || "";

            return [
              { key: "all" as const, label: "All Time", active: !s && !e },
              {
                key: "today" as const,
                label: "Today",
                active: s === todayStr && e === todayStr,
              },
              {
                key: "month" as const,
                label: "This Month",
                active: s === monthStartStr && e === todayStr,
              },
              {
                key: "30d" as const,
                label: "Last 30 Days",
                active: s === thirtyAgoStr && e === todayStr,
              },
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

        <View
          style={{
            flexDirection: "row",
            gap: 10,
            marginBottom: activeDatePicker ? 12 : 18,
          }}
        >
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
                  color={localFilters.startDate ? "#2563EB" : theme.textMuted}
                />
                <Text
                  style={{
                    fontSize: 12,
                    color: localFilters.startDate ? theme.text : theme.textMuted,
                  }}
                >
                  {localFilters.startDate
                    ? formatReadableDate(localFilters.startDate)
                    : "Select date"}
                </Text>
              </View>
              {Boolean(localFilters.startDate) && (
                <TouchableOpacity
                  onPress={() => updateField("startDate", "")}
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
                borderColor: activeDatePicker === "end" ? "#2563EB" : theme.border,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Calendar
                  size={14}
                  color={localFilters.endDate ? "#2563EB" : theme.textMuted}
                />
                <Text
                  style={{
                    fontSize: 12,
                    color: localFilters.endDate ? theme.text : theme.textMuted,
                  }}
                >
                  {localFilters.endDate
                    ? formatReadableDate(localFilters.endDate)
                    : "Select date"}
                </Text>
              </View>
              {Boolean(localFilters.endDate) && (
                <TouchableOpacity
                  onPress={() => updateField("endDate", "")}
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
                activeDatePicker === "start"
                  ? localFilters.startDate || ""
                  : localFilters.endDate || ""
              }
              minDate={
                activeDatePicker === "end"
                  ? localFilters.startDate || undefined
                  : undefined
              }
              highlightDate={
                activeDatePicker === "start"
                  ? localFilters.endDate || undefined
                  : localFilters.startDate || undefined
              }
              accentColor="#2563EB"
              onSelectDate={(dateStr) => {
                setLocalFilters((prev) => {
                  const next = { ...prev };
                  if (activeDatePicker === "start") {
                    next.startDate = dateStr;
                    if (prev.endDate && dateStr > prev.endDate) {
                      next.endDate = dateStr;
                    }
                  } else {
                    next.endDate = dateStr;
                    if (prev.startDate && dateStr < prev.startDate) {
                      next.startDate = dateStr;
                    }
                  }
                  return next;
                });
                setActiveDatePicker(null);
              }}
              onClose={() => setActiveDatePicker(null)}
            />
          </View>
        )}

        {/* QR Print Status */}
        {renderChipGroup(
          "QR PRINT STATUS",
          localFilters.printStatus || "All",
          printStatusList.map((p) => ({ key: p, label: p })),
          (val) => setLocalFilters((prev) => ({ ...prev, printStatus: val }))
        )}

        {/* Operational Status */}
        {renderChipGroup(
          "STATUS",
          localFilters.status || "All",
          statusList.map((s) => ({ key: s, label: s })),
          (val) => setLocalFilters((prev) => ({ ...prev, status: val }))
        )}

        {/* Expiry Status */}
        {renderChipGroup(
          "EXPIRY / VALIDITY STATUS",
          localFilters.expiryStatus || "All",
          EXPIRY_STATUS_OPTIONS,
          (val) => setLocalFilters((prev) => ({ ...prev, expiryStatus: val }))
        )}

        {/* Category */}
        {renderChipGroup(
          "CATEGORY",
          localFilters.category || "All",
          [
            { key: "All", label: "All Categories" },
            ...categories
              .filter((c) => c !== "All")
              .map((c) => ({ key: c, label: c })),
          ],
          (val) => setLocalFilters((prev) => ({ ...prev, category: val }))
        )}

        {/* Validation Period */}
        {renderChipGroup(
          "VALIDATION PERIOD",
          localFilters.validation || "All",
          [
            { key: "All", label: "All" },
            ...validations
              .filter((v) => v !== "All")
              .map((v) => ({ key: v, label: v })),
          ],
          (val) => setLocalFilters((prev) => ({ ...prev, validation: val }))
        )}

        {/* Make Year */}
        {makeYears.length > 0 &&
          renderChipGroup(
            "MAKE YEAR",
            localFilters.makeYear || "All",
            [
              { key: "All", label: "All" },
              ...makeYears
                .filter((y) => y !== "All")
                .map((y) => ({ key: y, label: y })),
            ],
            (val) => setLocalFilters((prev) => ({ ...prev, makeYear: val }))
          )}

        {/* Advanced Field Specifications Accordion */}
        <View style={{ marginBottom: 14 }}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setShowDeepFilters(!showDeepFilters)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: 10,
              backgroundColor: isDark ? "#1E1E1E" : "#F1F5F9",
              borderWidth: 1,
              borderColor: theme.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <SlidersHorizontal size={14} color="#2563EB" />
              <Text style={{ fontSize: 12, fontWeight: "600", color: theme.text }}>
                Advanced Field Specifications
              </Text>
            </View>
            {showDeepFilters ? (
              <ChevronUp size={16} color={theme.textMuted} />
            ) : (
              <ChevronDown size={16} color={theme.textMuted} />
            )}
          </TouchableOpacity>

          {showDeepFilters && (
            <View
              style={{
                marginTop: 10,
                padding: 12,
                borderRadius: 10,
                backgroundColor: isDark ? "#121212" : "#FAFAFA",
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              {renderDeepInputField(
                "Tool / Equipment Code",
                "toolCode",
                "e.g. TC-4029, SH-102..."
              )}
              {renderDeepInputField("Tool ID", "toolId", "e.g. 5555...")}
              {renderDeepInputField(
                "Safe Working Load (SWL)",
                "safeWorkingLoad",
                "e.g. 5 Ton, 10T..."
              )}
              {renderDeepInputField(
                "Capacity",
                "capacity",
                "e.g. 50kN, 200bar..."
              )}
              {renderDeepInputField(
                "Purchaser Name",
                "purchaserName",
                "e.g. L&T Power, Third Party..."
              )}
              {renderDeepInputField(
                "Supplier Code",
                "supplierCode",
                "e.g. SUP-100..."
              )}
              {renderDeepInputField("Job Code", "jobCode", "e.g. JOB-890...")}
              {renderDeepInputField("Remarks", "remarks", "Search remarks...")}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal Footer (Exact Challan Page Filter Style) */}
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
          onPress={handleApply}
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
  );
};
