import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { FileText, CheckCircle2, SlidersHorizontal, ChevronRight } from "lucide-react-native";
import { ScreenWrapper } from "@/components/layout/ScreenWrapper";
import { useAppTheme } from "@/context/ThemeContext";
import api from "@/services/api";
import { FormDefinition } from "@/services/formService";
import { SearchBar } from "@/components/common/SearchBar";
import { EmptyState } from "@/components/ui/EmptyState";

// Canonical 8 dynamic form schemas in exact server order to prevent any layout shift or content swap glitch
const CANONICAL_FORMS: FormDefinition[] = [
  {
    slug: "create-project",
    name: "Create Project",
    description: "Configure project details, site information, and required fields for creating new projects.",
    fields: [],
  },
  {
    slug: "create-store",
    name: "Create Store",
    description: "Configure store details, location information, and required fields for creating new stores.",
    fields: [],
  },
  {
    slug: "guest-user-form",
    name: "Guest User Form",
    description: "Configure customizable profile fields and validation rules for guest equipment scanner accounts.",
    fields: [],
  },
  {
    slug: "user-admin-form",
    name: "User / Admin Form",
    description: "Configure profile fields, RBAC role options, and validation rules for internal team member accounts.",
    fields: [],
  },
  {
    slug: "tool-form",
    name: "Add Tool Form",
    description: "Configure dynamic fields, tool specifications, and validation rules for creating and editing tools.",
    fields: [],
  },
  {
    slug: "subcontractor-form",
    name: "Subcontractor (Vendor) Form",
    description: "Configurable input fields, contact details, tax identifiers, and requirements for Subcontractor / Vendor profiles.",
    fields: [],
  },
  {
    slug: "scrap-dealer-form",
    name: "Scrap Dealer Form",
    description: "Customizable input fields, contact details, GST, PAN, and Scrap License details for Scrap Dealer profiles.",
    fields: [],
  },
  {
    slug: "supplier-form",
    name: "Supplier (Purchaser Name) Form",
    description: "Customizable fields for Suppliers and Procurement Sources used in tool creation and tracking.",
    fields: [],
  },
];

const FORM_SUBTEXT_OVERRIDES: Record<string, { legacy: string[]; next: string }> = {
  "create-project": {
    legacy: ["Form for creating a new project"],
    next: "Configure project details, site information, and required fields for creating new projects.",
  },
  "create-store": {
    legacy: ["Form for creating a new store"],
    next: "Configure store details, location information, and required fields for creating new stores.",
  },
  "tool-form": {
    legacy: [
      "Dynamic schema for creating and editing tools.",
      "Configure customizable tool fields, dynamic validation periods (1 Year, 2 Years, 3 Years), and inspection options.",
    ],
    next: "Configure dynamic fields, tool specifications, and validation rules for creating and editing tools.",
  },
};

// In-memory module cache to ensure instant, zero-flicker mounting on repeated navigations
let cachedFormsCache: FormDefinition[] | null = null;

export default function FormsManagementScreen() {
  const router = useRouter();
  const { theme, isDark } = useAppTheme();
  const [formsList, setFormsList] = useState<FormDefinition[]>(cachedFormsCache || CANONICAL_FORMS);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const loadForms = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      const response = await api.get<{ success: boolean; data: FormDefinition[] }>("/api/forms");
      if (response.data && response.data.success && Array.isArray(response.data.data)) {
        const filtered = response.data.data
          .filter(
            (f: any) =>
              f.slug !== "create-user" &&
              f.slug !== "user-form" &&
              f.slug !== "vendor-form" &&
              f.slug !== "tool-quick-view" &&
              f.slug !== "tool-details-view"
          )
          .map((f: any) => {
            const override = FORM_SUBTEXT_OVERRIDES[f.slug];
            if (override && (!f.description || override.legacy.includes(String(f.description).trim()))) {
              return { ...f, description: override.next };
            }
            return f;
          });
        if (filtered.length > 0) {
          cachedFormsCache = filtered;
          setFormsList(filtered);
        }
      }
    } catch (e) {
      // Keep existing schemas smoothly without disruption
    } finally {
      if (isManualRefresh) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadForms();
  }, [loadForms]);

  const onRefresh = () => {
    loadForms(true);
  };

  const filteredForms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return formsList;
    return formsList.filter(
      (f) =>
        (f.name && f.name.toLowerCase().includes(q)) ||
        (f.description && f.description.toLowerCase().includes(q)) ||
        (f.slug && f.slug.toLowerCase().includes(q))
    );
  }, [formsList, searchQuery]);

  return (
    <ScreenWrapper
      title="Forms Management"
      subtitle="Enterprise Dynamic Schema Configuration"
      showBackButton={true}
      requiredPage="/settings"
      scrollable={true}
      contentContainerStyle={{
        backgroundColor: isDark ? "#121212" : "#F8FAFC",
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[theme.primary]}
          tintColor={theme.primary}
        />
      }
    >
      <View style={{ marginBottom: 14 }}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search forms by name or description..."
        />
      </View>

      {filteredForms.length === 0 ? (
        <EmptyState
          title="No Forms Found"
          description="No form schemas matched your search criteria."
          actionTitle={searchQuery ? "Clear Search" : undefined}
          onAction={() => setSearchQuery("")}
        />
      ) : (
        filteredForms.map((f, i) => (
        <TouchableOpacity
          key={f.slug || String(i)}
          activeOpacity={0.75}
          onPress={() => router.push(`/settings/forms/${f.slug}` as any)}
          style={{
            backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
            borderRadius: 18,
            borderWidth: 1,
            borderColor: isDark ? "#2E2E33" : "#E2E8F0",
            marginBottom: 12,
            padding: 16,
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
          {/* Top Row: Icon, Title & Active Badge */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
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
                  backgroundColor: isDark ? "rgba(99, 102, 241, 0.16)" : "#EEF2FF",
                  borderWidth: 1,
                  borderColor: isDark ? "rgba(99, 102, 241, 0.3)" : "#DBEAFE",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 12,
                }}
              >
                <FileText size={20} color="#4F46E5" />
              </View>

              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: isDark ? "#FFFFFF" : "#0F172A",
                  letterSpacing: -0.2,
                  flex: 1,
                }}
                numberOfLines={1}
              >
                {f.name || f.slug}
              </Text>
            </View>

            {/* Status Pill Badge */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: isDark ? "rgba(16, 185, 129, 0.18)" : "#DCFCE7",
                borderWidth: 1,
                borderColor: isDark ? "rgba(16, 185, 129, 0.35)" : "#BBF7D0",
                paddingHorizontal: 8,
                paddingVertical: 2.5,
                borderRadius: 6,
              }}
            >
              <CheckCircle2 size={11} color={isDark ? "#34D399" : "#15803D"} />
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "800",
                  letterSpacing: 0.5,
                  color: isDark ? "#34D399" : "#15803D",
                }}
              >
                ACTIVE SCHEMA
              </Text>
            </View>
          </View>

          {/* Description Inset Specs Box */}
          <View
            style={{
              backgroundColor: isDark ? "#18181B" : "#F8FAFC",
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 10,
              marginVertical: 4,
              borderWidth: 1,
              borderColor: isDark ? "#27272A" : "#E2E8F0",
            }}
          >
            <Text
              style={{
                fontSize: 12.5,
                color: isDark ? "#94A3B8" : "#64748B",
                lineHeight: 18,
              }}
            >
              {f.description || "Configure custom dynamic fields and validation rules for this schema."}
            </Text>
          </View>

          {/* Action Row */}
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
              <SlidersHorizontal size={13} color={isDark ? "#94A3B8" : "#64748B"} />
              <Text style={{ fontSize: 12, color: isDark ? "#94A3B8" : "#64748B", fontWeight: "500" }}>
                {f.fields && f.fields.length > 0 ? `${f.fields.length} Custom Fields` : "Manage Schema"}
              </Text>
            </View>

            <View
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
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#4F46E5",
                }}
              >
                Configure Fields
              </Text>
              <ChevronRight size={13} color="#4F46E5" />
            </View>
          </View>
        </TouchableOpacity>
        ))
      )}
    </ScreenWrapper>
  );
}
