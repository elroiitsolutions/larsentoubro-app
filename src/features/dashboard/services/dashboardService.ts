import api from "@/services/api";
import {
  ExecutiveDashboardData,
  DashboardFilterParams,
} from "../types";

// In-Memory Client Dashboard Cache (TTL: 60s) for instant 0ms tab switching
let clientMemoryCache: { key: string; data: ExecutiveDashboardData; timestamp: number } | null = null;
const CLIENT_CACHE_TTL_MS = 60 * 1000;

const getCacheKey = (params: DashboardFilterParams = {}): string => {
  const { bypassCache, ...cleanParams } = params;
  return JSON.stringify(cleanParams);
};

export const dashboardService = {
  /**
   * Synchronously returns cached dashboard statistics if available and fresh (< 60s).
   */
  getCachedStats: (params: DashboardFilterParams = {}): ExecutiveDashboardData | null => {
    const key = getCacheKey(params);
    if (clientMemoryCache && clientMemoryCache.key === key && (Date.now() - clientMemoryCache.timestamp < CLIENT_CACHE_TTL_MS)) {
      return clientMemoryCache.data;
    }
    return null;
  },

  /**
   * Clears in-memory client dashboard cache.
   */
  clearCache: () => {
    clientMemoryCache = null;
  },

  /**
   * Retrieves consolidated or filtered executive dashboard statistics from existing backend.
   * Uses client memory cache when available unless bypassCache is requested.
   */
  getDashboardStats: async (params: DashboardFilterParams = {}, bypassCache: boolean = false): Promise<ExecutiveDashboardData> => {
    const shouldBypass = bypassCache || params.bypassCache === true;
    const key = getCacheKey(params);

    if (!shouldBypass && clientMemoryCache && clientMemoryCache.key === key && (Date.now() - clientMemoryCache.timestamp < CLIENT_CACHE_TTL_MS)) {
      return clientMemoryCache.data;
    }

    const cleanParams: Record<string, string> = {};
    Object.entries(params).forEach(([k, value]) => {
      if (value && value !== "All" && k !== "bypassCache") {
        cleanParams[k] = String(value);
      }
    });

    if (shouldBypass) {
      cleanParams.bypassCache = "true";
    }

    const response = await api.get("/api/dashboard/stats", { params: cleanParams });
    if (response.data && response.data.success) {
      clientMemoryCache = { key, data: response.data.data, timestamp: Date.now() };
      return response.data.data;
    }
    throw new Error(response.data?.message || "Failed to load dashboard metrics");
  },

  /**
   * Approves manual inspection and extends tool validity by 1 or 2 years.
   */
  extendToolLife: async (
    toolId: string,
    payload: { extensionYears: number; inspectorName: string; remarks?: string }
  ) => {
    clientMemoryCache = null;
    const response = await api.post(
      `/api/dashboard/tools/${encodeURIComponent(toolId)}/extend-life`,
      payload
    );
    return response.data;
  },
};

export default dashboardService;
