import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import {
  Recycle,
  RotateCcw,
  Calendar,
  Eye,
  CheckSquare,
  Square,
  Truck,
  X,
  Building2,
  Store as StoreIcon,
  Clock,
  ShieldAlert,
  Archive,
  Trash2,
  ChevronRight,
} from 'lucide-react-native';
import { ScreenWrapper } from '@/components/layout/ScreenWrapper';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuthStore } from '@/features/auth/store/authStore';
import { toolService } from '@/features/tools/services/toolService';
import { ToolRecord } from '@/features/tools/types';
import { SearchBar } from '@/components/common/SearchBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loader } from '@/components/ui/Loader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ToolPreviewModal } from '@/features/tools/components/ToolPreviewModal';
import { selectionStore } from '@/features/tools/utils/selectionStore';

type DisposalStatusTab = 'pending' | 'disposed' | 'all';

export default function ScrapListScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { user } = useAuthStore();
  const { theme, isDark } = useAppTheme();

  const [tools, setTools] = useState<ToolRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [disposalStatus, setDisposalStatus] = useState<DisposalStatusTab>(
    (params.tab as DisposalStatusTab) || 'all'
  );
  const [statusCounts, setStatusCounts] = useState<{ pending: number; disposed: number; all: number }>({
    pending: 0,
    disposed: 0,
    all: 0,
  });
  const [previewTool, setPreviewTool] = useState<ToolRecord | null>(null);

  // Multi-selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [actionLoading, setActionLoading] = useState(false);

  const isFocused = useIsFocused();
  const requestIdRef = useRef(0);

  const canManage = user?.role === 'Admin' || user?.role === 'Manager';

  const fetchScrappedTools = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    try {
      setError(null);
      const res = await toolService.getScrappedTools({
        search: searchQuery.trim(),
        disposalStatus,
        limit: 100,
      });
      if (reqId !== requestIdRef.current) return;
      setTools(res.data || []);
      if (res.counts) {
        setStatusCounts(res.counts);
      }
      // Clear selections that are no longer visible or selectable
      setSelectedIds(new Set());
    } catch (err: any) {
      if (reqId !== requestIdRef.current) return;
      setError(err?.response?.data?.message || err?.message || 'Failed to load scrapped tools.');
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
        setTabLoading(false);
        setRefreshing(false);
      }
    }
  }, [searchQuery, disposalStatus]);

  useEffect(() => {
    if (isFocused) {
      fetchScrappedTools();
    }
  }, [isFocused, fetchScrappedTools]);

  const handleTabChange = (nextTab: DisposalStatusTab) => {
    if (nextTab === disposalStatus) return;
    setSelectedIds(new Set());
    setTabLoading(true);
    setDisposalStatus(nextTab);
  };

  const toggleSelect = (id: string, isDisposed?: boolean) => {
    if (isDisposed) {
      Alert.alert('Notice', 'This equipment has already been disposed via a Delivery Challan.');
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const visibleTools = useMemo(() => {
    if (disposalStatus === 'disposed') {
      return tools.filter((t) => Boolean(t.isDisposed));
    }
    if (disposalStatus === 'pending') {
      return tools.filter((t) => !t.isDisposed);
    }
    return tools;
  }, [tools, disposalStatus]);

  const selectableTools = useMemo(
    () => visibleTools.filter((t) => !t.isDisposed),
    [visibleTools]
  );

  const isAllSelected =
    selectableTools.length > 0 && selectableTools.every((t) => selectedIds.has(t._id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableTools.map((t) => t._id)));
    }
  };

  const handleSingleRestore = (tool: ToolRecord) => {
    if (tool.isDisposed) {
      Alert.alert('Restricted', 'Cannot restore a tool that has already been disposed.');
      return;
    }

    Alert.alert(
      'Confirm Restore',
      `Are you sure you want to restore ${tool.toolId || tool.toolCode || 'this tool'} back to active store inventory?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: async () => {
            try {
              setActionLoading(true);
              setTools(prev => prev.filter(t => t._id !== tool._id));
              await toolService.restoreTool(tool._id);
              Alert.alert('Success', 'Tool restored to active store catalog.');
              fetchScrappedTools();
            } catch (err: any) {
              fetchScrappedTools();
              Alert.alert('Restore Failed', err?.response?.data?.message || err?.message || 'Could not restore tool.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleBulkRestore = () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    const idsToRestore = Array.from(selectedIds);

    Alert.alert(
      'Confirm Bulk Restore',
      `Are you sure you want to restore ${count} selected tool(s) back to active store catalog?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Restore (${count})`,
          onPress: async () => {
            try {
              setActionLoading(true);
              setTools(prev => prev.filter(t => !selectedIds.has(t._id)));
              setSelectedIds(new Set());
              await toolService.bulkRestoreTools(idsToRestore);
              Alert.alert('Success', `${count} tool(s) successfully restored.`);
              fetchScrappedTools();
            } catch (err: any) {
              fetchScrappedTools();
              Alert.alert('Restore Failed', err?.response?.data?.message || err?.message || 'Bulk restore failed.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleGenerateScrapDC = (singleToolId?: string) => {
    const idsToDispatch = singleToolId ? [singleToolId] : Array.from(selectedIds);
    if (idsToDispatch.length === 0) return;

    // Find the store ID of the first tool to pre-fill
    const targetTool = tools.find((t) => idsToDispatch.includes(t._id));
    const storeId =
      targetTool?.currentSite?._id ||
      targetTool?.store?._id ||
      targetTool?.storeId ||
      '';

    const selectedToolsList = tools.filter((t) => idsToDispatch.includes(t._id));
    selectionStore.setPendingChallan({
      storeId: String(storeId || ''),
      toolIds: idsToDispatch,
      tools: selectedToolsList,
    });

    router.push({
      pathname: '/challans/new',
      params: {
        isScrap: 'true',
        toolIds: idsToDispatch.join(','),
        storeId,
        selectedCount: idsToDispatch.length,
      },
    } as any);
  };

  return (
    <ScreenWrapper
      title="Scrap Disposal Register"
      showBack={true}
      onBack={() => router.push("/scrap")}
      requiredPage="/scrap"
    >
      {/* Disposal Status Segmented Tabs */}
      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: isDark ? '#1E1E1E' : '#F1F5F9',
            borderColor: isDark ? '#2E2E33' : '#E2E8F0',
          },
        ]}
      >
        {(
          [
            { key: 'all' as const, label: `All (${statusCounts.all})` },
            { key: 'pending' as const, label: `Pending (${statusCounts.pending})` },
            { key: 'disposed' as const, label: `Disposed (${statusCounts.disposed})` },
          ] as const
        ).map((tab) => {
          const isActive = disposalStatus === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.8}
              onPress={() => handleTabChange(tab.key)}
              style={[
                styles.tabItem,
                isActive && [
                  styles.tabItemActive,
                  { backgroundColor: '#2563EB' },
                ],
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color: isActive ? '#FFFFFF' : isDark ? '#94A3B8' : '#475569',
                    fontWeight: isActive ? '700' : '600',
                  },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Search Bar */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: isDark ? '#27272A' : '#E2E8F0',
          backgroundColor: isDark ? '#121212' : '#FFFFFF',
        }}
      >
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search scrap equipment by ID, description..."
        />
      </View>

      {/* Select All Sub-header for Selectable Items */}
      {!loading && !tabLoading && disposalStatus !== 'disposed' && selectableTools.length > 0 && (
        <View
          style={[
            styles.selectHeader,
            {
              backgroundColor: isDark ? '#18181B' : '#F8FAFC',
              borderColor: isDark ? '#27272A' : '#E2E8F0',
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleToggleSelectAll}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
          >
            {isAllSelected ? (
              <CheckSquare size={18} color="#2563EB" />
            ) : (
              <Square size={18} color="#94A3B8" />
            )}
            <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#CBD5E1' : '#475569' }}>
              {isAllSelected ? 'Deselect All' : `Select All (${selectableTools.length})`}
            </Text>
          </TouchableOpacity>

          {selectedIds.size > 0 && (
            <View
              style={{
                backgroundColor: isDark ? 'rgba(37, 99, 235, 0.2)' : '#EFF6FF',
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: isDark ? 'rgba(37, 99, 235, 0.35)' : '#BFDBFE',
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: isDark ? '#60A5FA' : '#1D4ED8' }}>
                {selectedIds.size} Selected
              </Text>
            </View>
          )}
        </View>
      )}

      {loading || tabLoading ? (
        <Loader fullScreen message="Loading scrap register..." />
      ) : error ? (
        <ErrorState title="Error Loading Scrap" message={error} onRetry={fetchScrappedTools} />
      ) : (
        <FlatList
          data={visibleTools}
          keyExtractor={(item) => item._id}
          style={{ flex: 1, backgroundColor: isDark ? '#121212' : '#F8FAFC' }}
          contentContainerStyle={{
            padding: 16,
            paddingBottom: selectedIds.size > 0 ? 120 : 60,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchScrappedTools();
              }}
              colors={[theme.primary]}
              tintColor={theme.primary}
            />
          }
          renderItem={({ item }) => {
            const isSelected = selectedIds.has(item._id);
            const isDisposed = Boolean(item.isDisposed);
            const dateStr = item.scrappedAt
              ? new Date(item.scrappedAt).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
              : '-';

            return (
              <Card
                className="mb-3"
                style={{
                  backgroundColor: isSelected
                    ? isDark
                      ? 'rgba(30, 58, 138, 0.25)'
                      : '#EFF6FF'
                    : isDark
                    ? '#1E1E1E'
                    : '#FFFFFF',
                  borderColor: isSelected
                    ? isDark
                      ? '#3B82F6'
                      : '#2563EB'
                    : isDark
                    ? '#2E2E33'
                    : '#E2E8F0',
                  borderWidth: isSelected ? 2 : 1,
                  borderRadius: 18,
                  padding: 16,
                  marginBottom: 12,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: isDark ? 0 : 0.05,
                  shadowRadius: 8,
                  elevation: 2,
                }}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setPreviewTool(item)}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      marginBottom: 10,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        flex: 1,
                        marginRight: 8,
                      }}
                    >
                      {/* Checkbox (only for non-disposed tools) */}
                      {!isDisposed ? (
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => toggleSelect(item._id, isDisposed)}
                          style={{ marginRight: 10 }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          {isSelected ? (
                            <CheckSquare size={22} color="#2563EB" />
                          ) : (
                            <Square size={22} color="#94A3B8" />
                          )}
                        </TouchableOpacity>
                      ) : (
                        <View style={{ marginRight: 10 }}>
                          <ShieldAlert size={20} color="#94A3B8" />
                        </View>
                      )}

                      {/* Equipment Squircle Icon */}
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 14,
                          backgroundColor: isDark ? 'rgba(234, 88, 12, 0.16)' : '#FFF7ED',
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(234, 88, 12, 0.3)' : '#FED7AA',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                        }}
                      >
                        <Recycle size={20} color="#EA580C" strokeWidth={2} />
                      </View>

                      <View style={{ flex: 1, justifyContent: 'center' }}>
                        <Text
                          style={{
                            fontSize: 15.5,
                            fontWeight: '700',
                            color: isDark ? '#FFFFFF' : '#0F172A',
                            letterSpacing: -0.2,
                          }}
                          numberOfLines={1}
                        >
                          {item.name || item.description || 'Industrial Equipment'}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '600',
                              color: isDark ? '#94A3B8' : '#64748B',
                            }}
                          >
                            ID:
                          </Text>
                          <View
                            style={{
                              backgroundColor: isDark ? '#27272A' : '#F1F5F9',
                              paddingHorizontal: 8,
                              paddingVertical: 2,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: isDark ? '#3F3F46' : '#E2E8F0',
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11.5,
                                fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                                fontWeight: '700',
                                color: isDark ? '#E2E8F0' : '#1E293B',
                              }}
                            >
                              {item.toolId || item.toolCode || item._id.substring(item._id.length - 6).toUpperCase()}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Status Badge */}
                    {isDisposed ? (
                      <View
                        style={{
                          backgroundColor: isDark ? '#27272A' : '#F1F5F9',
                          borderWidth: 1,
                          borderColor: isDark ? '#3F3F46' : '#CBD5E1',
                          paddingHorizontal: 8,
                          paddingVertical: 2.5,
                          borderRadius: 6,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '800',
                            letterSpacing: 0.5,
                            color: isDark ? '#CBD5E1' : '#475569',
                          }}
                        >
                          DISPOSED
                        </Text>
                      </View>
                    ) : (
                      <View
                        style={{
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
                          paddingHorizontal: 8,
                          paddingVertical: 2.5,
                          borderRadius: 6,
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '800',
                            letterSpacing: 0.5,
                            color: isDark ? '#F87171' : '#BE123C',
                          }}
                        >
                          PENDING DISPOSAL
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Metadata Specs Box */}
                  <View
                    style={{
                      backgroundColor: isDark ? '#18181B' : '#F8FAFC',
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderRadius: 14,
                      marginVertical: 4,
                      borderWidth: 1,
                      borderColor: isDark ? '#27272A' : '#E2E8F0',
                      gap: 6,
                    }}
                  >
                    <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                      Reason:{' '}
                      <Text style={{ fontWeight: '700', color: isDark ? '#F1F5F9' : '#0F172A' }}>
                        {item.scrapReason || 'Life Expired / Inspection Fail'}
                      </Text>
                    </Text>

                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                        Scrapped Date:{' '}
                        <Text style={{ fontWeight: '700', color: isDark ? '#F1F5F9' : '#0F172A' }}>
                          {dateStr}
                        </Text>
                      </Text>

                      {item.scrapValue ? (
                        <Text style={{ fontSize: 12, color: isDark ? '#34D399' : '#059669', fontWeight: '700' }}>
                          Value: ₹{Number(item.scrapValue).toLocaleString()}
                        </Text>
                      ) : null}
                    </View>

                    {item.currentSite && (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 2,
                        }}
                      >
                        <StoreIcon size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                        <Text
                          style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}
                          numberOfLines={1}
                        >
                          Store:{' '}
                          <Text style={{ fontWeight: '700', color: isDark ? '#F1F5F9' : '#0F172A' }}>
                            {item.currentSite?.name || 'Assigned Store'}
                          </Text>
                        </Text>
                      </View>
                    )}

                    {isDisposed && (item as any).disposalChallanId && (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 2,
                          paddingTop: 6,
                          borderTopWidth: 1,
                          borderColor: isDark ? '#27272A' : '#E2E8F0',
                        }}
                      >
                        <Truck size={13} color="#4F46E5" />
                        <Text style={{ fontSize: 12, color: '#4F46E5', fontWeight: '700' }}>
                          Disposed DC:{' '}
                          {(item as any).disposalChallanId?.challanNumber ||
                            String((item as any).disposalChallanId)}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Card Bottom Actions */}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: isDark ? '#27272A' : '#F1F5F9',
                      marginTop: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Eye size={14} color={isDark ? '#94A3B8' : '#64748B'} />
                      <Text
                        style={{
                          fontSize: 12,
                          color: isDark ? '#94A3B8' : '#64748B',
                          fontWeight: '500',
                        }}
                      >
                        View
                      </Text>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={(e) => {
                        e.stopPropagation();
                        setPreviewTool(item);
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: isDark ? 'rgba(99, 102, 241, 0.16)' : '#EEF2FF',
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(99, 102, 241, 0.3)' : '#DBEAFE',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#4F46E5' }}>
                        Full Details
                      </Text>
                      <ChevronRight size={13} color="#4F46E5" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              </Card>
            );
          }}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', paddingVertical: 20 }}>
              <EmptyState
                title="No Scrap Records"
                description={
                  disposalStatus === 'pending'
                    ? (statusCounts.disposed > 0
                        ? `No scrapped tools are currently pending disposal. (${statusCounts.disposed} tool${statusCounts.disposed > 1 ? 's have' : ' has'} already been disposed via DC)`
                        : 'No scrapped tools are currently pending disposal.')
                    : disposalStatus === 'disposed'
                      ? 'No scrapped tools have been disposed via Delivery Challans yet.'
                      : 'No tools found in the scrap register.'
                }
              />
              {disposalStatus === 'pending' && statusCounts.disposed > 0 && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleTabChange('disposed')}
                  style={{
                    marginTop: 14,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    backgroundColor: '#2563EB',
                    borderRadius: 10,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                    View Disposed Tools ({statusCounts.disposed})
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* Floating Multi-Selection Action Bar */}
      {selectedIds.size > 0 && (
        <SafeAreaView
          edges={['bottom']}
          style={[
            styles.floatingBar,
            {
              bottom: Platform.OS === 'ios' ? 92 : 82,
              backgroundColor: isDark ? '#1E1E1E' : '#0F172A',
              borderColor: isDark ? '#2E2E33' : '#1E293B',
            },
          ]}
        >
          <View style={styles.floatingBarHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={styles.badgePill}>
                <Text style={styles.badgePillText}>{selectedIds.size} Selected</Text>
              </View>
              <TouchableOpacity onPress={handleToggleSelectAll}>
                <Text style={{ fontSize: 12, color: '#818CF8', fontWeight: '600' }}>
                  {isAllSelected ? 'Deselect All' : 'Select All'}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={() => setSelectedIds(new Set())} style={{ padding: 4 }}>
              <X size={18} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
            {canManage && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleBulkRestore}
                disabled={actionLoading}
                style={[styles.barButton, { backgroundColor: '#334155' }]}
              >
                <RotateCcw size={14} color="#FFFFFF" />
                <Text style={styles.barButtonText}>Bulk Restore</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleGenerateScrapDC()}
              disabled={actionLoading}
              style={[
                styles.barButton,
                { backgroundColor: '#059669', flex: 1.4 },
              ]}
            >
              <Truck size={14} color="#FFFFFF" />
              <Text style={styles.barButtonText}>
                Generate Scrap DC ({selectedIds.size})
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      )}

      <ToolPreviewModal
        visible={!!previewTool}
        tool={previewTool}
        onClose={() => setPreviewTool(null)}
        onViewFullDetails={() => {
          if (previewTool) router.push(`/tools/${previewTool._id}` as any);
        }}
      />
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    padding: 4,
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  tabItemActive: {
    ...Platform.select({
      web: {
        boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
      },
    }),
  },
  tabText: {
    fontSize: 12,
  },
  selectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  floatingBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 1000,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    ...Platform.select({
      web: {
        boxShadow: '0 -4px 12px rgba(0,0,0,0.25)',
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 16,
      },
    }),
  },
  floatingBarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgePill: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  badgePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  barButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  barButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
