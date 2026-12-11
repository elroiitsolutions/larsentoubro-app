import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  CheckSquare,
  Square,
  Check,
  ShieldAlert,
  Clock,
  Layers,
  Archive,
  Tag,
  Store as StoreIcon,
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

export default function TrashScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { theme, isDark } = useAppTheme();

  const [tools, setTools] = useState<ToolRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Multi-selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [actionLoading, setActionLoading] = useState(false);

  const isAdmin = user?.role === 'Admin';

  const cleanToolId = (id?: string) => {
    if (!id) return '';
    return id.replace(/^__TRASHED_[^_]+_/, '').replace(/^__RESTORE_TEMP_[^_]+_/, '');
  };

  const fetchTrash = useCallback(async () => {
    try {
      setError(null);
      const res = await toolService.getDeletedTools({ search: searchQuery.trim(), limit: 100 });
      setTools(res.data || []);
      // Reset selected ids that are no longer in tools
      setSelectedIds(new Set());
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load trash archives.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    fetchTrash();
  }, [fetchTrash]);

  // Selection handlers
  const toggleSelect = (id: string) => {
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

  const isAllSelected = useMemo(() => {
    return tools.length > 0 && selectedIds.size === tools.length;
  }, [tools, selectedIds]);

  const handleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(tools.map((t) => t._id)));
    }
  };

  // Single Item Actions
  const handleRestore = async (id: string, name?: string) => {
    try {
      setActionLoading(true);
      setTools(prev => prev.filter(t => t._id !== id));
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      await toolService.restoreTool(id);
      Alert.alert('Restored', `"${name || 'Tool'}" has been restored to the active catalog.`);
      fetchTrash();
    } catch (err: any) {
      fetchTrash();
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to restore tool.');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePermanentDelete = (id: string, name?: string) => {
    Alert.alert(
      'Permanent Deletion',
      `Are you sure you want to permanently delete "${name || 'this equipment'}"? This record and its entire history CANNOT be recovered.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Permanently Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoading(true);
              setTools(prev => prev.filter(t => t._id !== id));
              setSelectedIds(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
              });
              await toolService.permanentDeleteTool(id);
              Alert.alert('Deleted', 'Tool permanently deleted from database.');
              fetchTrash();
            } catch (err: any) {
              fetchTrash();
              Alert.alert('Error', err?.response?.data?.message || err?.message || 'Permanent deletion failed.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  // Bulk Actions
  const handleBulkRestore = async () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    const idsToRestore = Array.from(selectedIds);

    Alert.alert(
      'Bulk Restore',
      `Restore ${count} selected ${count === 1 ? 'equipment' : 'equipments'} back to the active catalog?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Restore (${count})`,
          onPress: async () => {
            try {
              setActionLoading(true);
              setTools(prev => prev.filter(t => !selectedIds.has(t._id)));
              setSelectedIds(new Set());
              const res = await toolService.bulkRestoreTools(idsToRestore);
              Alert.alert('Success', res?.message || `${count} tools restored successfully.`);
              fetchTrash();
            } catch (err: any) {
              fetchTrash();
              Alert.alert('Error', err?.response?.data?.message || err?.message || 'Bulk restore failed.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleBulkPermanentDelete = () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    const idsToDelete = Array.from(selectedIds);

    Alert.alert(
      'Permanent Bulk Deletion',
      `CRITICAL WARNING: Are you sure you want to PERMANENTLY delete ${count} selected ${count === 1 ? 'equipment' : 'equipments'
      }? This action is irreversible.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Delete Forever (${count})`,
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoading(true);
              setTools(prev => prev.filter(t => !selectedIds.has(t._id)));
              setSelectedIds(new Set());
              const res = await toolService.bulkPermanentDeleteTools(idsToDelete);
              Alert.alert('Deleted', res?.message || `${count} tools permanently deleted.`);
              fetchTrash();
            } catch (err: any) {
              fetchTrash();
              Alert.alert(
                'Error',
                err?.response?.data?.message || err?.message || 'Bulk permanent deletion failed.'
              );
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScreenWrapper
      title="Trash & Archive Register"
      subtitle="Soft-deleted equipment awaiting restoration or disposal"
      showBack
      onBack={() => router.push("/scrap")}
      requiredPage="/trash"
    >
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
          placeholder="Search deleted tools by ID, code, serial..."
        />
      </View>

      {/* Bulk Selection Bar */}
      {tools.length > 0 && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 10,
            backgroundColor: isDark ? '#18181B' : '#F8FAFC',
            borderBottomWidth: 1,
            borderColor: isDark ? '#27272A' : '#E2E8F0',
          }}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleSelectAll}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
          >
            {isAllSelected ? (
              <CheckSquare size={18} color="#2563EB" />
            ) : (
              <Square size={18} color="#94A3B8" />
            )}
            <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#CBD5E1' : '#475569' }}>
              {isAllSelected ? 'Deselect All' : `Select All (${tools.length})`}
            </Text>
          </TouchableOpacity>

          {selectedIds.size > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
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
              <TouchableOpacity
                onPress={() => setSelectedIds(new Set())}
                style={{ paddingHorizontal: 6, paddingVertical: 2 }}
              >
                <Text style={{ fontSize: 11, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>Clear</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Main Content */}
      {loading ? (
        <Loader fullScreen message="Retrieving trash archive..." />
      ) : error ? (
        <ErrorState title="Failed to Load Archive" message={error} onRetry={fetchTrash} />
      ) : (
        <FlatList
          data={tools}
          keyExtractor={(item) => item._id}
          style={{ flex: 1, backgroundColor: isDark ? '#121212' : '#F8FAFC' }}
          contentContainerStyle={{
            padding: 16,
            paddingBottom: selectedIds.size > 0 ? 160 : 90,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchTrash();
              }}
              colors={[theme.primary]}
              tintColor={theme.primary}
            />
          }
          renderItem={({ item }) => {
            const isSelected = selectedIds.has(item._id);
            const displayCode = cleanToolId(item.toolId || item.toolCode) || item._id;

            return (
              <Card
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
                  activeOpacity={0.85}
                  onPress={() => toggleSelect(item._id)}
                >
                  {/* Top Header Row */}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      marginBottom: 10,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                      {/* Checkbox */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => toggleSelect(item._id)}
                        style={{ marginRight: 10 }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        {isSelected ? (
                          <CheckSquare size={22} color="#2563EB" />
                        ) : (
                          <Square size={22} color="#94A3B8" />
                        )}
                      </TouchableOpacity>

                      {/* Squircle Avatar */}
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 14,
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2',
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FECDD3',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                        }}
                      >
                        <Trash2 size={20} color="#E11D48" />
                      </View>

                      {/* Tool Title & Monospace ID Pill */}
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
                          {item.name || item.description || 'Archived Tool'}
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
                              {displayCode}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Status Badge: TRASHED */}
                    <View
                      style={{
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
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
                          color: isDark ? '#F87171' : '#BE123C',
                        }}
                      >
                        TRASHED
                      </Text>
                    </View>
                  </View>

                  {/* Contained Specs Inset Box */}
                  <View
                    style={{
                      backgroundColor: isDark ? '#18181B' : '#F8FAFC',
                      borderRadius: 14,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      marginVertical: 4,
                      borderWidth: 1,
                      borderColor: isDark ? '#27272A' : '#E2E8F0',
                      gap: 6,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Layers size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                        <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                          SN:{' '}
                          <Text style={{ fontWeight: '700', color: isDark ? '#F1F5F9' : '#0F172A' }}>
                            {item.serialNumber || 'N/A'}
                          </Text>
                        </Text>
                      </View>

                      {item.category && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Tag size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                          <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                            Category:{' '}
                            <Text style={{ fontWeight: '700', color: isDark ? '#F1F5F9' : '#0F172A' }}>
                              {item.category}
                            </Text>
                          </Text>
                        </View>
                      )}
                    </View>

                    {item.currentSite?.name && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <StoreIcon size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                        <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                          Site / Store:{' '}
                          <Text style={{ fontWeight: '700', color: isDark ? '#F1F5F9' : '#0F172A' }}>
                            {item.currentSite.name}
                          </Text>
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Bottom Action Row */}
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
                      <AlertTriangle size={13} color="#E11D48" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: isDark ? '#94A3B8' : '#64748B',
                          fontWeight: '500',
                        }}
                      >
                        Archived Equipment
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: isSelected ? theme.primary : isDark ? '#94A3B8' : '#64748B',
                        }}
                      >
                        {isSelected ? '✓ Selected' : 'Tap to Select'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              title="Trash Archive is Empty"
              description="No deleted equipment or tools are currently archived."
            />
          }
        />
      )}

      {/* Floating Batch Actions Dock */}
      {selectedIds.size > 0 && (
        <View
          style={{
            position: 'absolute',
            bottom: Platform.OS === 'ios' ? 92 : 82,
            left: 16,
            right: 16,
            zIndex: 1000,
            backgroundColor: isDark ? '#1E1E1E' : '#0F172A',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: isDark ? '#2E2E33' : '#1E293B',
            paddingHorizontal: 16,
            paddingVertical: 12,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 10,
            elevation: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <View style={{ flex: 1 }}>
            <Button
              title={`Restore (${selectedIds.size})`}
              onPress={handleBulkRestore}
              loading={actionLoading}
              variant="primary"
              size="md"
              icon={<RotateCcw size={16} color="#FFFFFF" />}
            />
          </View>

          {isAdmin && (
            <View style={{ flex: 1 }}>
              <Button
                title={`Delete Forever (${selectedIds.size})`}
                onPress={handleBulkPermanentDelete}
                loading={actionLoading}
                variant="destructive"
                size="md"
                icon={<Trash2 size={16} color="#FFFFFF" />}
              />
            </View>
          )}
        </View>
      )}
    </ScreenWrapper>
  );
}
