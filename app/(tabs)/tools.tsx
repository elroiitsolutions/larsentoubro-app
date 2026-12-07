import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import {
  Menu,
  ArrowLeft,
  Wrench,
  ChevronRight,
  Plus,
  Eye,
  SlidersHorizontal,
  Clock,
  CheckSquare,
  Square,
  ArrowRightLeft,
  Edit3,
  Truck,
  X,
  ClipboardCheck,
  Tag,
  Check,
  RotateCcw,
  Sparkles,
  Printer,
  Download,
  MapPin,
  Trash2,
} from "lucide-react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { toolService } from "@/features/tools/services/toolService";
import { ToolRecord, resolveValidationValue } from "@/features/tools/types";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useSidebarStore } from "@/store/sidebarStore";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/context/ThemeContext";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SearchBar } from "@/components/common/SearchBar";
import { ToolAdvancedFilterModal, ToolFilterState } from "@/features/tools/components/ToolAdvancedFilterModal";
import { ToolPreviewModal } from "@/features/tools/components/ToolPreviewModal";
import { ToolTransferModal } from "@/features/tools/components/ToolTransferModal";
import { ScrapModal } from "@/features/tools/components/ScrapModal";
import { BulkEditModal } from "@/features/tools/components/BulkEditModal";
import { BulkQrModal } from "@/features/tools/components/BulkQrModal";
import { ToolInspectionModal } from "@/features/tools/components/ToolInspectionModal";
import { SelectedToolsModal, BatchActionType } from "@/features/tools/components/SelectedToolsModal";
import { selectionStore } from "@/features/tools/utils/selectionStore";
import { useDebounce } from "@/hooks/useDebounce";
import { Loader } from "@/components/ui/Loader";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";

const QUICK_STATUS_OPTIONS = [
  { label: "All", value: "All", countKey: "all" },
  { label: "Available", value: "Available", countKey: "available", color: "#10B981" },
  { label: "Moving", value: "Moving", countKey: "moving", color: "#6366F1" },
  { label: "Repair", value: "Repair", countKey: "repair", color: "#F97316" },
  { label: "Missing", value: "Missing", countKey: "missing", color: "#EF4444" },
  { label: "Printed", value: "Printed", countKey: "printed", color: "#059669" },
  { label: "unPrinted", value: "Unprinted", countKey: "unprinted", color: "#64748B" },
];

export default function AllToolsScreen() {
  const flatListRef = useRef<FlatList>(null);
  const router = useRouter();
  const searchParams = useLocalSearchParams<{ status?: string; search?: string }>();
  const { user } = useAuthStore();
  const { openSidebar } = useSidebarStore();
  const { theme, isDark } = useAppTheme();

  const [tools, setTools] = useState<ToolRecord[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalServerTools, setTotalServerTools] = useState(0);
  const [statusCounts, setStatusCounts] = useState<{
    all?: number;
    available?: number;
    moving?: number;
    repair?: number;
    missing?: number;
    printed?: number;
    unprinted?: number;
  }>({});

  // Loading states
  const [initialLoading, setInitialLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLoadingMoreRef = useRef(false);
  const currentPageRef = useRef(1);
  const latestRequestIdRef = useRef(0);
  const isFirstMountRef = useRef(true);
  const hasMountedRef = useRef(false);

  // Search & Filters with debouncing
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 350);

  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [filters, setFilters] = useState<ToolFilterState>(() => ({
    status: searchParams.status || "All",
    printStatus: "All",
    expiryStatus: "All",
    startDate: "",
    endDate: "",
    category: "All",
    validation: "All",
    makeYear: "All",
  }));

  // Batch Operations & Selection State (exact tools page process)
  const [selectedToolIds, setSelectedToolIds] = useState<Set<string>>(new Set());
  const [selectedToolsMap, setSelectedToolsMap] = useState<Record<string, ToolRecord>>({});
  const [isSelectingAll, setIsSelectingAll] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedToolsModalOpen, setSelectedToolsModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [scrapModalOpen, setScrapModalOpen] = useState(false);
  const [bulkEditModalOpen, setBulkEditModalOpen] = useState(false);
  const [bulkQrModalOpen, setBulkQrModalOpen] = useState(false);
  const [inspectionModalOpen, setInspectionModalOpen] = useState(false);

  // Preview & Delete states
  const [previewTool, setPreviewTool] = useState<ToolRecord | null>(null);
  const [deletingTool, setDeletingTool] = useState<ToolRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const isAdmin = user?.role === "Admin";
  const canManageTools = isAdmin || user?.role === "Manager";
  const isInspectionRestricted = Boolean(!isAdmin && (user as any)?.hasInspectionAccess);
  const canInspect = isAdmin || (user as any)?.hasInspectionAccess;

  const isAllSelected = totalServerTools > 0 && selectedToolIds.size >= totalServerTools;

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.status && filters.status !== "All") count++;
    if (filters.printStatus && filters.printStatus !== "All") count++;
    if (filters.expiryStatus && filters.expiryStatus !== "All") count++;
    if (filters.startDate || filters.endDate) count++;
    if (filters.category && filters.category !== "All") count++;
    if (filters.validation && filters.validation !== "All") count++;
    if (filters.makeYear && filters.makeYear !== "All") count++;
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
      if (filters[k] && String(filters[k]).trim() !== "") count++;
    }
    return count;
  }, [filters]);

  // Sync incoming route params (e.g. from Dashboard cards)
  useEffect(() => {
    if (searchParams.status) {
      setFilters((prev) => ({
        ...prev,
        status: searchParams.status || "All",
      }));
    }
  }, [searchParams.status]);

  useEffect(() => {
    if (searchParams.search) {
      setSearchQuery(searchParams.search);
    }
  }, [searchParams.search]);

  const selectedTools = useMemo(() => {
    const list: ToolRecord[] = [];
    selectedToolIds.forEach((toolId) => {
      if (selectedToolsMap[toolId]) {
        list.push(selectedToolsMap[toolId]);
      } else {
        const found = tools.find((t) => t._id === toolId);
        if (found) {
          list.push(found);
        } else {
          list.push({ _id: toolId, status: "Available" } as ToolRecord);
        }
      }
    });
    return list;
  }, [selectedToolIds, selectedToolsMap, tools]);

  const primaryStoreId = useMemo(() => {
    const t = selectedTools[0];
    return t?.storeId || (typeof t?.store === "string" ? t.store : t?.store?._id) || "";
  }, [selectedTools]);

  const primaryStoreName = useMemo(() => {
    const t = selectedTools[0];
    return t?.storeName || t?.store?.name || "";
  }, [selectedTools]);

  const toggleSelectTool = useCallback((toolId: string, toolObj?: ToolRecord) => {
    setSelectedToolIds((prev) => {
      const next = new Set(prev);
      if (next.has(toolId)) {
        next.delete(toolId);
        if (next.size === 0) {
          setIsSelectionMode(false);
        }
      } else {
        next.add(toolId);
      }
      return next;
    });

    if (toolObj) {
      setSelectedToolsMap((prev) => ({
        ...prev,
        [toolId]: toolObj,
      }));
    }
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedToolIds(new Set());
    setSelectedToolsMap({});
    setIsSelectionMode(false);
    setSelectedToolsModalOpen(false);
  }, []);

  const getQueryParams = useCallback(
    (pageNumber: number = 1) => {
      const params: any = {
        page: pageNumber,
        limit: 50,
        search: debouncedSearchQuery.trim() || undefined,
        status: filters.status !== "All" ? filters.status : undefined,
        printStatus: filters.printStatus !== "All" ? filters.printStatus : undefined,
        expiryStatus: filters.expiryStatus && filters.expiryStatus !== "All" ? filters.expiryStatus : undefined,
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        category: filters.category !== "All" ? filters.category : undefined,
        validation: filters.validation !== "All" ? filters.validation : undefined,
        makeYear: filters.makeYear !== "All" ? filters.makeYear : undefined,
      };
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
        if (filters[k] && String(filters[k]).trim() !== "") {
          params[k] = String(filters[k]).trim();
        }
      }
      return params;
    },
    [debouncedSearchQuery, filters]
  );

  const loadInitialData = useCallback(async () => {
    try {
      setError(null);
      setInitialLoading(true);
      isLoadingMoreRef.current = false;
      currentPageRef.current = 1;

      const res = await toolService.getAllToolsPaginated(getQueryParams(1));
      const initialTools = res?.data || [];
      setTools(initialTools);
      if (res?.statusCounts) {
        setStatusCounts(res.statusCounts);
      }
      const trueTotal = res?.total ?? initialTools.length;
      setTotalServerTools(trueTotal);
      setPage(1);
      setHasMore(initialTools.length < trueTotal);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load equipment catalog."
      );
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, [getQueryParams]);

  useEffect(() => {
    loadInitialData();
    hasMountedRef.current = true;
  }, [loadInitialData]);

  useFocusEffect(
    useCallback(() => {
      if (!hasMountedRef.current) return;
      loadInitialData();
      handleClearSelection();
    }, [loadInitialData, handleClearSelection])
  );

  // Debounced search and filter query
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    if (initialLoading) return;

    setSelectedToolIds((prev) => {
      if (prev.size > 0) {
        setSelectedToolsMap({});
        setIsSelectionMode(false);
        return new Set();
      }
      return prev;
    });

    let isCancelled = false;
    const currentRequestId = ++latestRequestIdRef.current;

    async function executeSearch() {
      try {
        setIsSearching(true);
        isLoadingMoreRef.current = false;
        currentPageRef.current = 1;

        const res = await toolService.getAllToolsPaginated(getQueryParams(1));

        if (isCancelled || currentRequestId !== latestRequestIdRef.current) {
          return;
        }

        const newTools = res?.data || [];
        setTools(newTools);
        if (res?.statusCounts) {
          setStatusCounts(res.statusCounts);
        }
        const total = res?.total ?? newTools.length;
        setTotalServerTools(total);
        setPage(1);
        setHasMore(newTools.length < total);
      } catch (err: any) {
        if (!isCancelled && currentRequestId === latestRequestIdRef.current) {
          console.error("Tools search failed:", err);
        }
      } finally {
        if (!isCancelled && currentRequestId === latestRequestIdRef.current) {
          setIsSearching(false);
        }
      }
    }

    executeSearch();

    return () => {
      isCancelled = true;
    };
  }, [getQueryParams, initialLoading]);

  const handleLoadMore = async () => {
    if (isLoadingMoreRef.current || !hasMore || initialLoading || isSearching || refreshing) return;
    isLoadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const nextPage = currentPageRef.current + 1;
      const res = await toolService.getAllToolsPaginated(getQueryParams(nextPage));
      const newItems = res?.data || [];
      if (newItems.length > 0) {
        currentPageRef.current = nextPage;
        setPage(nextPage);
        setTools((prev) => {
          const existingIds = new Set(prev.map((t) => t._id));
          const uniqueNew = newItems.filter((t) => !existingIds.has(t._id));
          const updated = [...prev, ...uniqueNew];
          const total = res?.total ?? totalServerTools;
          setHasMore(updated.length < total);
          return updated;
        });
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error("Failed to load more tools on scroll:", err);
    } finally {
      isLoadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    isLoadingMoreRef.current = false;
    currentPageRef.current = 1;
    try {
      const res = await toolService.getAllToolsPaginated(getQueryParams(1));
      const newTools = res?.data || [];
      setTools(newTools);
      if (res?.statusCounts) {
        setStatusCounts(res.statusCounts);
      }
      const total = res?.total ?? newTools.length;
      setTotalServerTools(total);
      setPage(1);
      setHasMore(newTools.length < total);
    } catch (err) {
      console.error("Refresh tools error:", err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelectAll = async () => {
    if (isAllSelected) {
      setSelectedToolIds(new Set());
      setSelectedToolsMap({});
      setIsSelectionMode(false);
      return;
    }

    try {
      setIsSelectingAll(true);
      const params = {
        ...getQueryParams(1),
        limit: 200,
      };
      const res = await toolService.getAllToolsPaginated(params);
      const toolRecords = res?.data || tools;
      const toolIds = toolRecords.map((t) => t._id);

      const map: Record<string, ToolRecord> = {};
      toolRecords.forEach((t) => {
        if (t._id) map[t._id] = t;
      });

      setSelectedToolIds(new Set(toolIds));
      setSelectedToolsMap(map);
      setIsSelectionMode(true);
    } catch (err: any) {
      console.error("Failed to select all tools:", err);
      // Fallback to loaded tools
      const map: Record<string, ToolRecord> = {};
      const ids: string[] = [];
      tools.forEach((t) => {
        if (t._id) {
          ids.push(t._id);
          map[t._id] = t;
        }
      });
      setSelectedToolIds(new Set(ids));
      setSelectedToolsMap(map);
      setIsSelectionMode(true);
    } finally {
      setIsSelectingAll(false);
    }
  };

  const handleExportTools = async () => {
    try {
      setExporting(true);
      const params = {
        ...getQueryParams(1),
        limit: 200,
      };
      const res = await toolService.getAllToolsPaginated(params);
      const toolsToExport = res?.data || tools;

      if (!toolsToExport || toolsToExport.length === 0) {
        Alert.alert("Export Error", "No equipment records to export.");
        return;
      }

      const rowsHtml = toolsToExport
        .map((t, idx) => {
          const code = t.toolId || t.toolCode || (t._id ? t._id.substring(t._id.length - 6).toUpperCase() : "-");
          const desc = t.name || t.description || t.toolType || "Industrial Equipment";
          const statusVal = t.status || "Available";
          const category = t.category || t.toolType || "-";
          const capacity = t.capacity || t.safeWorkingLoad || "-";
          const makeYear = t.makeYear || "-";
          const supplier = t.purchaserName || t.supplierCode || "-";
          const supplyDate = t.dateOfSupply ? new Date(t.dateOfSupply).toLocaleDateString() : "-";
          const validity = resolveValidationValue(t);
          const storeLoc = t.storeName || (t.store && t.store.name) || "-";

          const badgeColor =
            statusVal === "Available"
              ? "badge-avail"
              : statusVal === "Moving" || statusVal === "In Use"
              ? "badge-moving"
              : "badge-repair";

          return `
            <tr>
              <td style="text-align: center; color: #64748B;">${idx + 1}</td>
              <td style="font-family: monospace; font-weight: 700;">${code}</td>
              <td style="font-weight: 600;">${desc}</td>
              <td><span class="badge ${badgeColor}">${statusVal}</span></td>
              <td>${category}</td>
              <td>${storeLoc}</td>
              <td>${capacity}</td>
              <td>${makeYear}</td>
              <td>${supplier}</td>
              <td>${supplyDate}</td>
              <td>${validity}</td>
            </tr>
          `;
        })
        .join("");

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <title>Tools Registry Export</title>
          <style>
            @page { size: A4 landscape; margin: 8mm; }
            * { box-sizing: border-box; }
            body { font-family: -apple-system, system-ui, sans-serif; margin: 0; padding: 12px; color: #0F172A; }
            .header-bar { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #002B66; padding-bottom: 10px; margin-bottom: 12px; }
            .lnt-title { font-size: 18px; font-weight: 800; color: #002B66; letter-spacing: 0.5px; }
            .sub-title { font-size: 11px; color: #475569; margin-top: 3px; font-weight: 500; }
            .meta-right { text-align: right; font-size: 10px; color: #64748B; }
            table { width: 100%; border-collapse: collapse; font-size: 9.5px; margin-top: 6px; }
            th { background: #F1F5F9; color: #0F172A; font-weight: 700; text-align: left; padding: 6px 7px; border: 1px solid #CBD5E1; text-transform: uppercase; font-size: 8.5px; }
            td { padding: 6px 7px; border: 1px solid #E2E8F0; vertical-align: middle; }
            tr:nth-child(even) { background: #F8FAFC; }
            .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-weight: 700; font-size: 8.5px; }
            .badge-avail { background: #ECFDF5; color: #059669; }
            .badge-moving { background: #FFFBEB; color: #D97706; }
            .badge-repair { background: #FEF2F2; color: #DC2626; }
            .footer { margin-top: 14px; border-top: 1px solid #CBD5E1; padding-top: 6px; display: flex; justify-content: space-between; font-size: 9px; color: #94A3B8; }
          </style>
        </head>
        <body>
          <div class="header-bar">
            <div>
              <div class="lnt-title">LARSEN &amp; TOUBRO — ALL TOOLS REGISTRY EXPORT</div>
              <div class="sub-title">Facility: <strong>Enterprise Fleet</strong> • Total Exported: <strong>${toolsToExport.length} Tools</strong></div>
            </div>
            <div class="meta-right">
              <div>Export Date: ${new Date().toLocaleDateString("en-GB")} ${new Date().toLocaleTimeString()}</div>
              <div>L&amp;T Asset Tracking System</div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width: 25px; text-align: center;">#</th>
                <th>Tool ID / Tag</th>
                <th>Description</th>
                <th>Status</th>
                <th>Category</th>
                <th>Store / Location</th>
                <th>Capacity / SWL</th>
                <th>Year</th>
                <th>Supplier</th>
                <th>Supply Date</th>
                <th>Validity</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
          <div class="footer">
            <div>Larsen &amp; Toubro Construction • Equipment Management</div>
            <div>Total Tools: ${toolsToExport.length}</div>
          </div>
        </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          UTI: ".pdf",
          mimeType: "application/pdf",
        });
      } else {
        Alert.alert("Export Ready", `PDF generated successfully at: ${uri}`);
      }
    } catch (err: any) {
      console.error("Export tools error:", err);
      Alert.alert("Export Failed", err?.message || "Could not generate PDF export.");
    } finally {
      setExporting(false);
    }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedToolIds);
    if (ids.length === 0) return;
    const nonDeletable = selectedTools.filter((t) => {
      const s = (t.status || "").trim().toLowerCase();
      return s !== "available" && s !== "missing";
    });
    if (nonDeletable.length > 0) {
      Alert.alert(
        "Action Blocked",
        "Cannot delete equipment that is Moving or In Use. Only Available and Missing tools can be moved to Trash."
      );
      return;
    }

    Alert.alert(
      "Delete Selected Tools",
      `Are you sure you want to move ${ids.length} selected equipment to Trash?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await toolService.bulkDeleteTools(undefined, ids);
              Alert.alert("Success", `${ids.length} tools moved to Trash.`);
              handleClearSelection();
              loadInitialData();
            } catch (err: any) {
              Alert.alert(
                "Bulk Delete Failed",
                err?.response?.data?.message || err?.message || "Could not delete selected tools."
              );
            }
          },
        },
      ]
    );
  };

  const handleBatchAction = (action: BatchActionType) => {
    setSelectedToolsModalOpen(false);
    switch (action) {
      case "transfer": {
        const storeIds = Array.from(
          new Set(
            selectedTools
              .map((t) => t.storeId || (typeof t.store === "string" ? t.store : t.store?._id))
              .filter(Boolean)
          )
        );
        if (storeIds.length > 1) {
          Alert.alert(
            "Multiple Stores Selected",
            "Selected tools belong to different stores. Please filter or select equipment from a single store to perform a transfer."
          );
          return;
        }
        setTransferModalOpen(true);
        break;
      }
      case "challan": {
        const storeIds = Array.from(
          new Set(
            selectedTools
              .map((t) => t.storeId || (typeof t.store === "string" ? t.store : t.store?._id))
              .filter(Boolean)
          )
        );
        if (storeIds.length > 1) {
          Alert.alert(
            "Multiple Stores Selected",
            "Selected tools belong to different stores. Please select tools from a single store to generate a Delivery Challan."
          );
          return;
        }
        const targetStoreId = storeIds[0] || primaryStoreId || "";
        selectionStore.setPendingChallan({
          storeId: targetStoreId,
          toolIds: Array.from(selectedToolIds),
          tools: selectedTools,
        });
        router.push({
          pathname: "/challans/new",
          params: {
            storeId: targetStoreId,
            selectedCount: selectedToolIds.size,
            ...(selectedToolIds.size <= 50 ? { toolIds: Array.from(selectedToolIds).join(",") } : {}),
          },
        } as any);
        break;
      }
      case "qr":
        setBulkQrModalOpen(true);
        break;
      case "inspect":
        setInspectionModalOpen(true);
        break;
      case "edit":
        setBulkEditModalOpen(true);
        break;
      case "scrap":
        setScrapModalOpen(true);
        break;
      case "delete":
        handleBulkDelete();
        break;
    }
  };

  const isToolDeletable = (status?: string): boolean => {
    const s = (status || "").trim().toLowerCase();
    return s === "available" || s === "missing";
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTool) return;
    if (!isToolDeletable(deletingTool.status)) {
      Alert.alert(
        "Action Blocked",
        `Cannot delete equipment with status "${deletingTool.status}". Only Available and Missing tools can be moved to Trash.`
      );
      setDeletingTool(null);
      return;
    }
    try {
      setDeleteLoading(true);
      await toolService.deleteTool(deletingTool._id);
      setTools((prev) => prev.filter((t) => t._id !== deletingTool._id));
      setTotalServerTools((prev) => Math.max(0, prev - 1));
      setDeletingTool(null);
      Alert.alert("Success", "Tool moved to Trash.");
    } catch (err: any) {
      Alert.alert(
        "Delete Failed",
        err?.response?.data?.message || err?.message || "Could not delete tool."
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: isDark ? "#121212" : "#F8FAFC" }}
    >
      <StatusBar style="auto" />

      {/* Primary Header (Exact Tools Page Header Architecture) */}
      {isSelectionMode ? (
        /* Elevated Selection Bar */
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 12,
            paddingVertical: 10,
            backgroundColor: isDark ? "#1E3A8A" : "#2563EB",
            borderBottomWidth: 1,
            borderBottomColor: isDark ? "#1E40AF" : "#1D4ED8",
          }}
        >
          {/* Left Side: Count Badge & Clear */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1, marginRight: 6 }}>
            <View
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.2)",
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 9999,
              }}
            >
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#FFFFFF",
                }}
              >
                {selectedToolIds.size.toLocaleString()} / {totalServerTools.toLocaleString()} Selected
              </Text>
            </View>
            {selectedToolIds.size > 0 && (
              <TouchableOpacity
                onPress={handleClearSelection}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                style={{ paddingVertical: 4, paddingHorizontal: 4 }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: "#E0E7FF",
                    textDecorationLine: "underline",
                  }}
                >
                  Clear
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Right Side: Select/Deselect All, Done */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isSelectingAll}
              onPress={handleSelectAll}
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.15)",
                borderColor: "rgba(255, 255, 255, 0.25)",
                borderWidth: 1,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
              }}
            >
              {isSelectingAll ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={{ transform: [{ scale: 0.7 }] }} />
              ) : (
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                  {isAllSelected ? "Deselect All" : "Select All"}
                </Text>
              )}
            </TouchableOpacity>

             <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setIsSelectionMode(false)}
              style={{
                backgroundColor: "#FFFFFF",
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#4338CA" }}>
                Done
              </Text>
            </TouchableOpacity> 
          </View>
        </View>
      ) : (
        /* Normal Header */
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingVertical: 12,
            backgroundColor: theme.headerBg,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 8 }}>
            <TouchableOpacity
              activeOpacity={0.7}
              delayPressIn={0}
              onPress={() => {
                if (router.canGoBack()) router.back();
                else openSidebar();
              }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: isDark ? "#262626" : "#F1F5F9",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 10,
              }}
            >
              <Menu size={18} color={isDark ? "#E2E8F0" : "#475569"} />
            </TouchableOpacity>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "800",
                  color: isDark ? "#FFFFFF" : "#0F172A",
                  letterSpacing: -0.3,
                }}
                numberOfLines={1}
              >
                All Tools
              </Text>
              <View
                style={{
                  backgroundColor: isDark ? "#262626" : "#F1F5F9",
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: isDark ? "#2E2E33" : "#E2E8F0",
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "800",
                    color: isDark ? "#94A3B8" : "#64748B",
                  }}
                >
                  {totalServerTools.toLocaleString()}
                </Text>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            {/* Select Button */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setIsSelectionMode(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: isDark ? "#262626" : "#F1F5F9",
                borderWidth: 1,
                borderColor: isDark ? "#2E2E33" : "#E2E8F0",
                paddingHorizontal: 8,
                paddingVertical: 7,
                borderRadius: 12,
              }}
            >
              <CheckSquare size={13} color={isDark ? "#94A3B8" : "#475569"} />
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: "700",
                  color: isDark ? "#E2E8F0" : "#334155",
                }}
              >
                Select
              </Text>
            </TouchableOpacity>

            {/* Export Button */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleExportTools}
              disabled={exporting}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: isDark ? "#262626" : "#F1F5F9",
                borderWidth: 1,
                borderColor: isDark ? "#2E2E33" : "#E2E8F0",
                paddingHorizontal: 8,
                paddingVertical: 7,
                borderRadius: 12,
              }}
            >
              {exporting ? (
                <ActivityIndicator size="small" color="#059669" />
              ) : (
                <Download size={13} color="#059669" />
              )}
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: "700",
                  color: isDark ? "#F1F5F9" : "#1E293B",
                }}
              >
                Export
              </Text>
            </TouchableOpacity>

            {/* Add Tool Button */}
            {canManageTools && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push("/tools/form" as any)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: "#2563EB",
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: 12,
                }}
              >
                <Plus size={14} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#FFFFFF" }}>
                  Add Tool
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Search & Filter Header (Exact Ribbon Structure from StoreToolsPage) */}
      <View
        style={{
          paddingTop: 12,
          paddingHorizontal: 16,
          paddingBottom: 8,
          backgroundColor: theme.headerBg,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <View className="flex-1">
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search all equipment, tags, sites..."
              loading={isSearching}
              onClear={() => setSearchQuery("")}
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setFilterModalVisible(true)}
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

        {/* Quick Filter Status Ribbon */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingVertical: 4, gap: 6 }}
        >
          {QUICK_STATUS_OPTIONS.map((opt) => {
            const isActive =
              opt.value === "Printed"
                ? filters.printStatus === "Printed" && (filters.status === "All" || !filters.status)
                : opt.value === "Unprinted"
                ? (filters.printStatus === "Unprinted" || filters.printStatus === "Not Printed") && (filters.status === "All" || !filters.status)
                : opt.value === "All"
                ? (filters.status === "All" || !filters.status) && (filters.printStatus === "All" || !filters.printStatus)
                : filters.status === opt.value && (filters.printStatus === "All" || !filters.printStatus);

            const tabStoreCount = statusCounts[opt.countKey as keyof typeof statusCounts];
            const countToDisplay = isActive
              ? totalServerTools
              : tabStoreCount !== undefined
              ? tabStoreCount
              : opt.value === "All"
              ? totalServerTools
              : undefined;

            return (
              <TouchableOpacity
                key={opt.value}
                activeOpacity={0.7}
                onPress={() => {
                  if (opt.value === "Printed") {
                    setFilters((prev) => ({
                      ...prev,
                      status: "All",
                      printStatus: prev.printStatus === "Printed" ? "All" : "Printed",
                    }));
                  } else if (opt.value === "Unprinted") {
                    setFilters((prev) => ({
                      ...prev,
                      status: "All",
                      printStatus: prev.printStatus === "Unprinted" ? "All" : "Unprinted",
                    }));
                  } else if (opt.value === "All") {
                    setFilters((prev) => ({
                      ...prev,
                      status: "All",
                      printStatus: "All",
                    }));
                  } else {
                    setFilters((prev) => ({
                      ...prev,
                      status: prev.status === opt.value ? "All" : opt.value,
                      printStatus: "All",
                    }));
                  }
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 6.5,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: isActive
                    ? "#2563EB"
                    : isDark
                    ? "#333333"
                    : "#E2E8F0",
                  backgroundColor: isActive
                    ? "#2563EB"
                    : isDark
                    ? "#262626"
                    : "#FFFFFF",
                }}
              >
                {opt.color && (
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: isActive ? "#FFFFFF" : opt.color,
                    }}
                  />
                )}
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: isActive
                      ? "#FFFFFF"
                      : isDark
                      ? "#E2E8F0"
                      : "#334155",
                  }}
                >
                  {opt.label}
                  {countToDisplay !== undefined ? ` (${countToDisplay.toLocaleString()})` : ""}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Active Custom Filter Badges */}
        {(filters.category !== "All" ||
          filters.validation !== "All" ||
          filters.makeYear !== "All" ||
          (filters.expiryStatus && filters.expiryStatus !== "All") ||
          Boolean(filters.startDate || filters.endDate) ||
          (filters.printStatus && filters.printStatus !== "All" && filters.status !== "All") ||
          (filters.toolCode && filters.toolCode.trim() !== "") ||
          (filters.purchaserName && filters.purchaserName.trim() !== "")) && (
          <View className="flex-row flex-wrap items-center gap-1.5 pt-2">
            {(filters.startDate || filters.endDate) && (
              <View className="flex-row items-center bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-lg gap-1">
                <Clock size={10} color="#2563EB" />
                <Text className="text-[11px] font-semibold text-blue-900 dark:text-blue-200">
                  {filters.startDate || "..."} → {filters.endDate || "..."}
                </Text>
                <TouchableOpacity
                  onPress={() => setFilters((prev) => ({ ...prev, startDate: "", endDate: "" }))}
                  className="ml-0.5"
                >
                  <X size={12} color="#2563EB" />
                </TouchableOpacity>
              </View>
            )}

            {filters.expiryStatus && filters.expiryStatus !== "All" && (
              <View className="flex-row items-center bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-lg gap-1">
                <Clock size={10} color="#D97706" />
                <Text className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                  {filters.expiryStatus === "expiring_soon"
                    ? "Expiring Soon"
                    : filters.expiryStatus === "expired"
                    ? "Expired"
                    : "Valid"}
                </Text>
                <TouchableOpacity
                  onPress={() => setFilters((prev) => ({ ...prev, expiryStatus: "All" }))}
                  className="ml-0.5"
                >
                  <X size={12} color="#D97706" />
                </TouchableOpacity>
              </View>
            )}
            {filters.printStatus && filters.printStatus !== "All" && filters.status !== "All" && (
              <View className="flex-row items-center bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-lg gap-1">
                <Printer size={10} color="#2563EB" />
                <Text className="text-[11px] font-semibold text-blue-900 dark:text-blue-200">
                  QR: {filters.printStatus}
                </Text>
                <TouchableOpacity
                  onPress={() => setFilters((prev) => ({ ...prev, printStatus: "All" }))}
                  className="ml-0.5"
                >
                  <X size={12} color="#2563EB" />
                </TouchableOpacity>
              </View>
            )}

            {filters.category !== "All" && (
              <View className="flex-row items-center bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-lg gap-1">
                <Tag size={10} color="#2563EB" />
                <Text className="text-[11px] font-semibold text-blue-900 dark:text-blue-200">
                  {filters.category}
                </Text>
                <TouchableOpacity
                  onPress={() => setFilters((prev) => ({ ...prev, category: "All" }))}
                  className="ml-0.5"
                >
                  <X size={12} color="#2563EB" />
                </TouchableOpacity>
              </View>
            )}

            {filters.validation !== "All" && (
              <View className="flex-row items-center bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-lg gap-1">
                <Clock size={10} color="#D97706" />
                <Text className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                  {filters.validation}
                </Text>
                <TouchableOpacity
                  onPress={() => setFilters((prev) => ({ ...prev, validation: "All" }))}
                  className="ml-0.5"
                >
                  <X size={12} color="#D97706" />
                </TouchableOpacity>
              </View>
            )}

            {filters.makeYear !== "All" && (
              <View className="flex-row items-center bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-2 py-0.5 rounded-lg gap-1">
                <Text className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                  Year: {filters.makeYear}
                </Text>
                <TouchableOpacity
                  onPress={() => setFilters((prev) => ({ ...prev, makeYear: "All" }))}
                  className="ml-0.5"
                >
                  <X size={12} color="#64748B" />
                </TouchableOpacity>
              </View>
            )}

            {filters.toolCode && filters.toolCode.trim() !== "" && (
              <View className="flex-row items-center bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-2 py-0.5 rounded-lg gap-1">
                <Text className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                  Code: {filters.toolCode}
                </Text>
                <TouchableOpacity
                  onPress={() => setFilters((prev) => ({ ...prev, toolCode: "" }))}
                  className="ml-0.5"
                >
                  <X size={12} color="#64748B" />
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              onPress={() =>
                setFilters({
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
                })
              }
              className="flex-row items-center gap-0.5 px-2 py-0.5"
            >
              <RotateCcw size={10} color="#64748B" />
              <Text className="text-[11px] font-semibold text-slate-500">Reset</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Tools Catalog Content (Exact Card Layout from Tools Page) */}
      {initialLoading ? (
        <Loader fullScreen message="Loading equipment catalog..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Tools"
          message={error}
          onRetry={loadInitialData}
        />
      ) : (
        <FlatList
          ref={flatListRef}
          data={tools}
          style={{ flex: 1, backgroundColor: isDark ? "#121212" : "#F8FAFC" }}
          extraData={selectedToolIds}
          bounces={true}
          overScrollMode="always"
          initialNumToRender={20}
          maxToRenderPerBatch={25}
          windowSize={11}
          removeClippedSubviews={true}
          decelerationRate="normal"
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          keyExtractor={(item, index) => (item._id ? `${item._id}-${index}` : String(index))}
          contentContainerStyle={{
            padding: 16,
            paddingBottom: selectedToolIds.size > 0 ? 170 : 90,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.primary]}
              tintColor={theme.primary}
            />
          }
          renderItem={({ item }) => {
            const validationVal = resolveValidationValue(item);
            const isSelected = selectedToolIds.has(item._id);
            const locationName =
              item.storeName ||
              (item.store && item.store.name) ||
              (item.project && item.project.name) ||
              (item.currentSite && item.currentSite.name) ||
              null;

            return (
              <Card
                className="mb-3"
                style={{
                  backgroundColor: isSelected
                    ? isDark
                      ? "rgba(30, 58, 138, 0.25)"
                      : "#EFF6FF"
                    : isDark
                    ? "#1E1E1E"
                    : "#FFFFFF",
                  borderColor: isSelected
                    ? isDark
                      ? "#3B82F6"
                    : "#2563EB"
                    : isDark
                    ? "#2E2E33"
                    : "#E2E8F0",
                  borderWidth: isSelected ? 2 : 1,
                  borderRadius: 18,
                  padding: 16,
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: isDark ? 0 : 0.05,
                  shadowRadius: 8,
                  elevation: 2,
                }}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    if (isSelectionMode) {
                      toggleSelectTool(item._id, item);
                    } else {
                      setPreviewTool(item);
                    }
                  }}
                  onLongPress={() => {
                    if (!isSelectionMode) {
                      setIsSelectionMode(true);
                    }
                    toggleSelectTool(item._id, item);
                  }}
                >
                  {/* Card Header Row */}
                  <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 8 }}>
                      {isSelectionMode && (
                        <TouchableOpacity
                          onPress={() => toggleSelectTool(item._id, item)}
                          style={{ marginRight: 10 }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          {isSelected ? (
                            <CheckSquare size={22} color="#2563EB" />
                          ) : (
                            <Square size={22} color="#94A3B8" />
                          )}
                        </TouchableOpacity>
                      )}

                      {/* Wrench Icon Box */}
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 14,
                          backgroundColor: isDark ? "rgba(99, 102, 241, 0.18)" : "#EEF2FF",
                          alignItems: "center",
                          justifyContent: "center",
                          marginRight: 12,
                        }}
                      >
                        <Wrench size={20} color="#6366F1" />
                      </View>

                      {/* Tool Title & ID Pill */}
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
                          {item.name || item.description || item.toolType || "Industrial Tool"}
                        </Text>

                        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 }}>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "600",
                              color: isDark ? "#94A3B8" : "#64748B",
                            }}
                          >
                            ID:
                          </Text>
                          <View
                            style={{
                              backgroundColor: isDark ? "#27272A" : "#F1F5F9",
                              paddingHorizontal: 8,
                              paddingVertical: 2,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: isDark ? "#3F3F46" : "#E2E8F0",
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11.5,
                                fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                                fontWeight: "700",
                                color: isDark ? "#E2E8F0" : "#1E293B",
                              }}
                            >
                              {item.toolId || item.toolCode || item._id.substring(item._id.length - 6).toUpperCase()}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Badges Column: Status + Printed */}
                    <View style={{ alignItems: "flex-end", gap: 5 }}>
                      {/* Status Badge */}
                      {(() => {
                        const statusText = (item.status || "Available").toUpperCase();
                        let bg = isDark ? "rgba(16, 185, 129, 0.2)" : "#DCFCE7";
                        let border = isDark ? "rgba(16, 185, 129, 0.35)" : "#BBF7D0";
                        let text = isDark ? "#34D399" : "#15803D";

                        if (
                          statusText.includes("MISSING") ||
                          statusText.includes("DAMAGED") ||
                          statusText.includes("LOST") ||
                          statusText.includes("REJECTED")
                        ) {
                          bg = isDark ? "rgba(239, 68, 68, 0.2)" : "#FEE2E2";
                          border = isDark ? "rgba(239, 68, 68, 0.35)" : "#FECACA";
                          text = isDark ? "#F87171" : "#BE123C";
                        } else if (statusText.includes("REPAIR") || statusText.includes("MAINTENANCE")) {
                          bg = isDark ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7";
                          border = isDark ? "rgba(245, 158, 11, 0.35)" : "#FDE68A";
                          text = isDark ? "#FBBF24" : "#B45309";
                        } else if (
                          statusText.includes("TRANSIT") ||
                          statusText.includes("MOVING") ||
                          statusText.includes("ASSIGNED") ||
                          statusText.includes("PENDING")
                        ) {
                          bg = isDark ? "rgba(59, 130, 246, 0.2)" : "#DBEAFE";
                          border = isDark ? "rgba(59, 130, 246, 0.35)" : "#BFDBFE";
                          text = isDark ? "#60A5FA" : "#1D4ED8";
                        } else if (statusText.includes("SCRAP") || statusText.includes("DECOMMISSIONED")) {
                          bg = isDark ? "rgba(168, 85, 247, 0.2)" : "#F3E8FF";
                          border = isDark ? "rgba(168, 85, 247, 0.35)" : "#E9D5FF";
                          text = isDark ? "#C084FC" : "#7E22CE";
                        }

                        return (
                          <View
                            style={{
                              backgroundColor: bg,
                              borderWidth: 1,
                              borderColor: border,
                              borderRadius: 6,
                              paddingHorizontal: 8,
                              paddingVertical: 2.5,
                            }}
                          >
                            <Text
                              style={{
                                color: text,
                                fontSize: 10,
                                fontWeight: "800",
                                letterSpacing: 0.5,
                              }}
                            >
                              {statusText}
                            </Text>
                          </View>
                        );
                      })()}

                      {/* Printed Badge */}
                      <View
                        style={{
                          backgroundColor: item.isPrinted
                            ? isDark
                              ? "rgba(16, 185, 129, 0.18)"
                              : "#DCFCE7"
                            : isDark
                            ? "rgba(245, 158, 11, 0.18)"
                            : "#FEF3C7",
                          borderWidth: 1,
                          borderColor: item.isPrinted
                            ? isDark
                              ? "rgba(16, 185, 129, 0.35)"
                              : "#BBF7D0"
                            : isDark
                            ? "rgba(245, 158, 11, 0.35)"
                            : "#FDE68A",
                          borderRadius: 6,
                          paddingHorizontal: 8,
                          paddingVertical: 2.5,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: "800",
                            color: item.isPrinted
                              ? isDark
                                ? "#34D399"
                                : "#15803D"
                              : isDark
                              ? "#FBBF24"
                              : "#B45309",
                          }}
                        >
                          {item.isPrinted ? "✓ Printed" : "Not Printed"}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Specs Row */}
                  <View
                    style={{
                      backgroundColor: isDark ? "#18181B" : "#F8FAFC",
                      borderRadius: 14,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      marginVertical: 4,
                      flexDirection: "row",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderWidth: 1,
                      borderColor: isDark ? "#27272A" : "#E2E8F0",
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Tag size={13} color={isDark ? "#94A3B8" : "#64748B"} />
                      <Text style={{ fontSize: 12, color: isDark ? "#94A3B8" : "#64748B", fontWeight: "500" }}>
                        Category:{" "}
                        <Text style={{ fontWeight: "700", color: isDark ? "#F1F5F9" : "#0F172A" }}>
                          {item.category || item.toolType || "General"}
                        </Text>
                      </Text>
                    </View>

                    {validationVal !== "-" && (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Clock size={13} color={isDark ? "#94A3B8" : "#64748B"} />
                        <Text style={{ fontSize: 12, color: isDark ? "#94A3B8" : "#64748B", fontWeight: "500" }}>
                          Validation:{" "}
                          <Text style={{ fontWeight: "700", color: isDark ? "#F1F5F9" : "#0F172A" }}>
                            {validationVal}
                          </Text>
                        </Text>
                      </View>
                    )}

                    {locationName && (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, width: "100%", marginTop: 2 }}>
                        <MapPin size={13} color={isDark ? "#94A3B8" : "#64748B"} />
                        <Text style={{ fontSize: 12, color: isDark ? "#94A3B8" : "#64748B", fontWeight: "500" }} numberOfLines={1}>
                          Store:{" "}
                          <Text style={{ fontWeight: "700", color: isDark ? "#F1F5F9" : "#0F172A" }}>
                            {locationName}
                          </Text>
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Card Action Row */}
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
                      <Eye size={14} color={isDark ? "#94A3B8" : "#64748B"} />
                      <Text
                        style={{
                          fontSize: 12,
                          color: isDark ? "#94A3B8" : "#64748B",
                          fontWeight: "500",
                        }}
                      >
                        Tap for Quick View
                      </Text>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={(e) => {
                        e.stopPropagation();
                        router.push(`/tools/${item._id}` as any);
                      }}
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
                        Full Details
                      </Text>
                      <ChevronRight size={13} color="#4F46E5" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              </Card>
            );
          }}
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 20, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator size="small" color="#2563EB" />
                <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 6, fontWeight: "600" }}>
                  Loading more equipment...
                </Text>
              </View>
            ) : !hasMore && tools.length > 0 ? (
              <View style={{ paddingVertical: 20, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: "600" }}>
                  All {totalServerTools.toLocaleString()} tools loaded
                </Text>
              </View>
            ) : (
              <View style={{ height: 20 }} />
            )
          }
          ListEmptyComponent={
            isSearching ? (
              <View style={{ paddingVertical: 40, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator size="small" color="#2563EB" />
                <Text style={{ fontSize: 13, color: theme.textSecondary, marginTop: 8, fontWeight: "600" }}>
                  Searching catalog...
                </Text>
              </View>
            ) : (
              <EmptyState
                title="No Tools Found"
                description={
                  searchQuery || activeFilterCount > 0
                    ? "No tools matched your current filter criteria."
                    : "No equipment registered in the catalog yet."
                }
                actionTitle={
                  searchQuery || activeFilterCount > 0
                    ? "Clear Filters"
                    : undefined
                }
                onAction={() => {
                  setSearchQuery("");
                  setFilters({
                    status: "All",
                    printStatus: "All",
                    expiryStatus: "All",
                    startDate: "",
                    endDate: "",
                    category: "All",
                    validation: "All",
                    makeYear: "All",
                  });
                }}
              />
            )
          }
        />
      )}

      {/* Floating Selected Tools Trigger Bar (Elevated above Bottom Navigation Bar) */}
      {selectedToolIds.size > 0 && (
        <View
          style={{
            position: "absolute",
            bottom: Platform.OS === "ios" ? 92 : 82,
            left: 14,
            right: 14,
            zIndex: 1000,
            elevation: 16,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.25,
            shadowRadius: 10,
          }}
        >
          <View
            style={{
              backgroundColor: isDark ? "#1E1E1E" : "#0F172A",
              borderColor: isDark ? "#2E2E33" : "#334155",
              borderWidth: 1,
              borderRadius: 18,
              padding: 10,
              paddingHorizontal: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            {/* Left: Tap to open modal */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setSelectedToolsModalOpen(true)}
              style={{ flexDirection: "row", alignItems: "center" }}
            >
              <View
                style={{
                  backgroundColor: "#2563EB",
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 9999,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>
                  {selectedToolIds.size.toLocaleString()} Selected
                </Text>
              </View>
            </TouchableOpacity>

            {/* Right: Actions Button & Clear */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setSelectedToolsModalOpen(true)}
                style={{
                  backgroundColor: "#2563EB",
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Sparkles size={14} color="#FFFFFF" />
                <Text style={{ fontSize: 12, fontWeight: "800", color: "#FFFFFF" }}>
                  Options
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleClearSelection}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{
                  padding: 8,
                  borderRadius: 12,
                  backgroundColor: isDark ? "#262626" : "#334155",
                  borderWidth: 1,
                  borderColor: isDark ? "#2E2E33" : "#475569",
                }}
              >
                <X size={14} color="#94A3B8" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Selected Tools Options Modal */}
      <SelectedToolsModal
        visible={selectedToolsModalOpen}
        onClose={() => setSelectedToolsModalOpen(false)}
        selectedTools={selectedTools}
        onDeselectTool={toggleSelectTool}
        onClearSelection={handleClearSelection}
        onSelectAction={handleBatchAction}
        canInspect={canInspect}
        isInspectionRestricted={isInspectionRestricted}
        isAdmin={isAdmin}
        onToolsUpdated={loadInitialData}
      />

      {/* Advanced Filter Modal */}
      <ToolAdvancedFilterModal
        visible={filterModalVisible}
        onClose={() => setFilterModalVisible(false)}
        filters={filters}
        onApply={(newFilters) => setFilters(newFilters)}
      />

      {/* Quick Tool Preview Modal */}
      <ToolPreviewModal
        visible={!!previewTool}
        tool={previewTool}
        onClose={() => setPreviewTool(null)}
        onViewFullDetails={() => {
          if (previewTool) {
            router.push(`/tools/${previewTool._id}` as any);
          }
        }}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationDialog
        visible={!!deletingTool}
        title="Delete Tool"
        message={`Are you sure you want to delete "${deletingTool?.name || deletingTool?.description}"? This action moves the tool to Trash.`}
        confirmText="Delete"
        destructive
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingTool(null)}
      />

      {/* Batch Action Modals */}
      <ToolTransferModal
        visible={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        sourceStoreId={primaryStoreId}
        sourceStoreName={primaryStoreName}
        toolIds={Array.from(selectedToolIds)}
        selectedTools={selectedTools}
        onSuccess={() => {
          handleClearSelection();
          loadInitialData();
        }}
      />

      <ScrapModal
        visible={scrapModalOpen}
        onClose={() => setScrapModalOpen(false)}
        toolIds={Array.from(selectedToolIds)}
        selectedTools={selectedTools}
        onSuccess={() => {
          handleClearSelection();
          loadInitialData();
        }}
      />

      <BulkEditModal
        visible={bulkEditModalOpen}
        onClose={() => setBulkEditModalOpen(false)}
        storeId={primaryStoreId || undefined}
        toolIds={Array.from(selectedToolIds)}
        onSuccess={() => {
          handleClearSelection();
          loadInitialData();
        }}
      />

      <BulkQrModal
        visible={bulkQrModalOpen}
        onClose={() => setBulkQrModalOpen(false)}
        tools={selectedTools}
        onStatusChange={() => {
          loadInitialData();
        }}
      />

      <ToolInspectionModal
        visible={inspectionModalOpen}
        onClose={() => setInspectionModalOpen(false)}
        selectedTools={selectedTools}
        onSuccess={() => {
          handleClearSelection();
          loadInitialData();
        }}
      />
    </SafeAreaView>
  );
}
