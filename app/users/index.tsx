import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  Users,
  User,
  Shield,
  Mail,
  Phone,
  Building,
  UserPlus,
  Edit2,
  Lock,
  Layers,
  ClipboardCheck,
  FolderGit2,
  Store,
  UserCheck,
  Calendar,
  Clock,
  Trash2,
  Tag,
  LayoutDashboard,
  ShieldAlert,
} from 'lucide-react-native';
import { ScreenWrapper } from '@/components/layout/ScreenWrapper';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuthStore } from '@/features/auth/store/authStore';
import { userService } from '@/features/users/services/userService';
import { guestUserService } from '@/features/users/services/guestUserService';
import { UserRecord, GuestUserRecord } from '@/features/users/types';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card } from '@/components/ui/Card';
import { Loader } from '@/components/ui/Loader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { UserFormModal } from '@/features/users/components/UserFormModal';
import { SubuserFormModal } from '@/features/users/components/SubuserFormModal';
import { GuestUserFormModal } from '@/features/users/components/GuestUserFormModal';
import { ExtendGuestModal } from '@/features/users/components/ExtendGuestModal';
import { countSelectablePages } from '@/utils/permissions';

type UserTab = 'users' | 'subusers' | 'guests';

export default function UsersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string; extendGuestId?: string }>();
  const { theme, isDark } = useAppTheme();
  const { user: currentUser } = useAuthStore();

  const isAdmin = currentUser?.role === 'Admin';
  const canManageSubusers = Boolean(
    isAdmin || (currentUser as any)?.canCreateUser
  );

  const [activeTab, setActiveTab] = useState<UserTab>(() => {
    if (params.tab === 'guests') return 'guests';
    if (params.tab === 'subusers') return 'subusers';
    return isAdmin ? 'users' : 'subusers';
  });
  const [userList, setUserList] = useState<UserRecord[]>([]);
  const [guestList, setGuestList] = useState<GuestUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Primary User Modal State
  const [userModalVisible, setUserModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);

  // Subuser Modal State
  const [subuserModalVisible, setSubuserModalVisible] = useState(false);
  const [selectedSubuser, setSelectedSubuser] = useState<UserRecord | null>(null);

  // Guest User Modal State
  const [guestModalVisible, setGuestModalVisible] = useState(false);
  const [selectedGuest, setSelectedGuest] = useState<GuestUserRecord | null>(null);

  // Extend Guest Modal State
  const [extendModalVisible, setExtendModalVisible] = useState(false);
  const [guestToExtend, setGuestToExtend] = useState<GuestUserRecord | null>(null);

  useEffect(() => {
    if (!isAdmin && activeTab === 'users' && params.tab !== 'users') {
      setActiveTab('subusers');
    }
  }, [isAdmin, activeTab, params.tab]);

  // Sync tab from params if changed
  useEffect(() => {
    if (params.tab === 'guests' && activeTab !== 'guests') {
      setActiveTab('guests');
    } else if (params.tab === 'subusers' && activeTab !== 'subusers') {
      setActiveTab('subusers');
    } else if (params.tab === 'users' && activeTab !== 'users' && isAdmin) {
      setActiveTab('users');
    }
  }, [params.tab, isAdmin]);

  // Auto-open Extend Guest Modal if extendGuestId is passed
  useEffect(() => {
    if (params.extendGuestId) {
      if (activeTab !== 'guests') {
        setActiveTab('guests');
        return;
      }
      const existing = guestList.find((g) => g._id === params.extendGuestId);
      if (existing) {
        setGuestToExtend(existing);
        setExtendModalVisible(true);
      } else {
        guestUserService.getGuestUserById(params.extendGuestId).then((g) => {
          if (g) {
            setGuestToExtend(g);
            setExtendModalVisible(true);
          }
        }).catch((e) => console.warn("Failed to find guest to extend:", e));
      }
    }
  }, [params.extendGuestId, activeTab, guestList]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      if (activeTab === 'guests') {
        const data = await guestUserService.getGuestUsers();
        setGuestList(data || []);
      } else if (isAdmin && activeTab === 'users') {
        const data = await userService.getUsers({ type: 'internal' });
        // Organization Users tab: strictly primary organization users (Admin & User)
        const orgUsers = (data || []).filter(
          (u) => u.role !== 'Vendor' && u.role !== 'Subuser'
        );
        setUserList(orgUsers);
      } else {
        const data = await userService.getSubusers();
        // Subuser Team Accounts tab: strictly subuser accounts
        const subusersList = (data || []).filter((u) => u.role === 'Subuser');
        setUserList(subusersList);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load directory list.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, isAdmin]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleOpenAdd = () => {
    if (activeTab === 'guests') {
      setSelectedGuest(null);
      setGuestModalVisible(true);
    } else if (isAdmin && activeTab === 'users') {
      setSelectedUser(null);
      setUserModalVisible(true);
    } else {
      setSelectedSubuser(null);
      setSubuserModalVisible(true);
    }
  };

  const handleEditItem = (item: UserRecord) => {
    if (isAdmin && activeTab === 'users') {
      setSelectedUser(item);
      setUserModalVisible(true);
    } else {
      setSelectedSubuser(item);
      setSubuserModalVisible(true);
    }
  };

  const handleEditGuest = (guest: GuestUserRecord) => {
    setSelectedGuest(guest);
    setGuestModalVisible(true);
  };

  const handleOpenExtendGuest = (guest: GuestUserRecord) => {
    setGuestToExtend(guest);
    setExtendModalVisible(true);
  };

  const handleDeleteGuest = (guest: GuestUserRecord) => {
    Alert.alert(
      'Delete Guest User',
      `Are you sure you want to delete guest account for "${guest.name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await guestUserService.deleteGuestUser(guest._id);
              Alert.alert('Deleted', 'Guest account deleted successfully.');
              fetchData();
            } catch (err: any) {
              Alert.alert(
                'Delete Failed',
                err?.response?.data?.message || err?.message || 'Could not delete guest user.'
              );
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const filteredUserList = userList.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      !searchQuery ||
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.user_id && u.user_id.toLowerCase().includes(q)) ||
      (u.role && u.role.toLowerCase().includes(q))
    );
  });

  const filteredGuestList = guestList.filter((g) => {
    const q = searchQuery.toLowerCase();
    return (
      !searchQuery ||
      (g.name && g.name.toLowerCase().includes(q)) ||
      (g.phone && g.phone.toLowerCase().includes(q)) ||
      (g.email && g.email.toLowerCase().includes(q)) ||
      (g.organization && g.organization.toLowerCase().includes(q)) ||
      (g.purpose && g.purpose.toLowerCase().includes(q))
    );
  });

  return (
    <ScreenWrapper
      title={isAdmin ? "Users & Access Directory" : "Subuser Team Accounts"}
      showBack
      requiredPage="/users"
    >
      {/* Tabs Switcher: Org Users | Subusers | Guest Users */}
      {(isAdmin || canManageSubusers) && (
        <View
          style={[
            styles.tabBar,
            {
              backgroundColor: isDark ? '#1E1E1E' : '#F1F5F9',
              borderColor: isDark ? '#2E2E33' : '#E2E8F0',
            },
          ]}
        >
          {[
            ...(isAdmin ? [{ key: 'users' as const, label: 'Org Users' }] : []),
            { key: 'subusers' as const, label: 'Subuser Accounts' },
            { key: 'guests' as const, label: 'Guest Users' },
          ].map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.8}
                onPress={() => setActiveTab(tab.key)}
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
      )}

      {/* Search Bar & Add Button Row */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 10,
          backgroundColor: isDark ? '#121212' : '#F8FAFC',
          borderBottomWidth: 1,
          borderColor: isDark ? '#27272A' : '#E2E8F0',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <View style={{ flex: 1 }}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={
              activeTab === 'guests'
                ? 'Search guests, mobile, org...'
                : `Search ${activeTab === 'users' ? 'users' : 'subusers'}...`
            }
          />
        </View>

        {(isAdmin || (canManageSubusers && (activeTab === 'subusers' || activeTab === 'guests'))) && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleOpenAdd}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              backgroundColor: theme.primary,
              paddingHorizontal: 12,
              height: 44,
              borderRadius: 12,
            }}
          >
            <UserPlus size={15} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 }}>
              {activeTab === 'guests'
                ? 'Add Guest'
                : isAdmin && activeTab === 'users'
                ? 'Add User / Admin'
                : 'Add Subuser'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* List */}
      {loading ? (
        <Loader fullScreen message="Loading directory records..." />
      ) : error ? (
        <ErrorState title="Error" message={error} onRetry={fetchData} />
      ) : activeTab === 'guests' ? (
        <FlatList
          data={filteredGuestList}
          keyExtractor={(item) => item._id}
          style={{ flex: 1, backgroundColor: isDark ? '#121212' : '#F8FAFC' }}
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
          renderItem={({ item }) => {
            const status = item.computedStatus || item.status || 'Active';
            const isExpired = status === 'Expired';
            const isExpiringSoon = status === 'Expiring Soon';

            let statusBg = isDark ? 'rgba(16, 185, 129, 0.2)' : '#DCFCE7';
            let statusBorder = isDark ? 'rgba(16, 185, 129, 0.35)' : '#BBF7D0';
            let statusText = isDark ? '#34D399' : '#15803D';

            if (isExpired) {
              statusBg = isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2';
              statusBorder = isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA';
              statusText = isDark ? '#F87171' : '#BE123C';
            } else if (isExpiringSoon) {
              statusBg = isDark ? 'rgba(245, 158, 11, 0.2)' : '#FEF3C7';
              statusBorder = isDark ? 'rgba(245, 158, 11, 0.35)' : '#FDE68A';
              statusText = isDark ? '#FBBF24' : '#B45309';
            }

            return (
              <Card
                className="mb-3"
                style={{
                  backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: isDark ? '#2E2E33' : '#E2E8F0',
                  padding: 16,
                  marginBottom: 12,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: isDark ? 0 : 0.05,
                  shadowRadius: 8,
                  elevation: 2,
                }}
              >
                {/* Header: Avatar, Name, Guest Badge, Status */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    marginBottom: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                    {/* Squircle Avatar */}
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : '#FEF3C7',
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(245, 158, 11, 0.3)' : '#FDE68A',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 12,
                      }}
                    >
                      <User size={20} color="#D97706" />
                    </View>

                    <View style={{ flex: 1, justifyContent: 'center' }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: '700',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                          letterSpacing: -0.2,
                        }}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                        <View
                          style={{
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 6,
                            backgroundColor: isDark ? '#27272A' : '#F1F5F9',
                            borderWidth: 1,
                            borderColor: isDark ? '#3F3F46' : '#E2E8F0',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '700',
                              color: isDark ? '#E2E8F0' : '#475569',
                              textTransform: 'uppercase',
                            }}
                          >
                            Guest Access
                          </Text>
                        </View>

                        {item.organization ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Building size={11} color="#64748B" />
                            <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '500' }}>
                              {item.organization}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  {/* Status Badge */}
                  <View
                    style={{
                      backgroundColor: statusBg,
                      borderWidth: 1,
                      borderColor: statusBorder,
                      borderRadius: 6,
                      paddingHorizontal: 8,
                      paddingVertical: 2.5,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        letterSpacing: 0.5,
                        color: statusText,
                      }}
                    >
                      {status.toUpperCase()}
                    </Text>
                  </View>
                </View>

                {/* Inset Specs / Contact Box */}
                <View
                  style={{
                    backgroundColor: isDark ? '#18181B' : '#F8FAFC',
                    borderRadius: 14,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    marginVertical: 4,
                    borderWidth: 1,
                    borderColor: isDark ? '#27272A' : '#E2E8F0',
                    gap: 8,
                  }}
                >
                  {/* Contact info: Phone & Email */}
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                        borderWidth: 1,
                        borderColor: isDark ? '#27272A' : '#E2E8F0',
                        borderRadius: 8,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                      }}
                    >
                      <Phone size={12} color="#059669" />
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '600',
                          fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                          color: isDark ? '#CBD5E1' : '#334155',
                        }}
                      >
                        +91 {item.phone}
                      </Text>
                    </View>

                    {item.email ? (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 5,
                          backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                          borderWidth: 1,
                          borderColor: isDark ? '#27272A' : '#E2E8F0',
                          borderRadius: 8,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                        }}
                      >
                        <Mail size={12} color="#2563EB" />
                        <Text style={{ fontSize: 11, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                          {item.email}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Purpose / visit notes */}
                  {item.purpose ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <Tag size={12} color="#64748B" />
                      <Text
                        style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', flex: 1, fontWeight: '500' }}
                        numberOfLines={1}
                      >
                        Purpose: <Text style={{ fontWeight: '700', color: isDark ? '#F1F5F9' : '#0F172A' }}>{item.purpose}</Text>
                      </Text>
                    </View>
                  ) : null}

                  {/* Dates & Validity row */}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Calendar size={12} color="#64748B" />
                      <Text style={{ fontSize: 11, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                        Start: {formatDate(item.startDate || item.createdAt)}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Clock size={12} color={isExpired ? '#DC2626' : isExpiringSoon ? '#D97706' : '#64748B'} />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: isExpired
                            ? '#DC2626'
                            : isExpiringSoon
                            ? '#D97706'
                            : (isDark ? '#94A3B8' : '#64748B'),
                        }}
                      >
                        Exp: {formatDate(item.expiresAt)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Card Action Row */}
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
                    <User size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                    <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                      Guest Account
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {/* Extend Button */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleOpenExtendGuest(item)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(16, 185, 129, 0.3)' : '#A7F3D0',
                      }}
                    >
                      <Clock size={12} color="#059669" />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#047857' }}>
                        Extend
                      </Text>
                    </TouchableOpacity>

                    {/* Edit Profile */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleEditGuest(item)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: isDark ? 'rgba(99, 102, 241, 0.16)' : '#EEF2FF',
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(99, 102, 241, 0.3)' : '#DBEAFE',
                      }}
                    >
                      <Edit2 size={12} color="#4F46E5" />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#4F46E5' }}>
                        Edit
                      </Text>
                    </TouchableOpacity>

                    {/* Delete Guest */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleDeleteGuest(item)}
                      style={{
                        width: 32,
                        height: 32,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 10,
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FECACA',
                      }}
                    >
                      <Trash2 size={13} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              title="No Guest Users Found"
              description="No temporary guest accounts matched your search criteria."
              actionTitle={canManageSubusers ? "Add Guest User" : undefined}
              onAction={canManageSubusers ? handleOpenAdd : undefined}
            />
          }
        />
      ) : (
        <FlatList
          data={filteredUserList}
          keyExtractor={(item) => item._id}
          style={{ flex: 1, backgroundColor: isDark ? '#121212' : '#F8FAFC' }}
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
          renderItem={({ item }) => {
            const isSubuser = Boolean(item.parentUser || activeTab === 'subusers');
            const parentName =
              typeof item.parentUser === 'object'
                ? item.parentUser?.name || item.parentUser?.email
                : item.parentUser;

            const isAdminRole = item.role === 'Admin';
            const roleUpper = (item.role || 'User').toUpperCase();

            let roleBg = isDark ? 'rgba(99, 102, 241, 0.2)' : '#EEF2FF';
            let roleBorder = isDark ? 'rgba(99, 102, 241, 0.35)' : '#C7D2FE';
            let roleText = isDark ? '#818CF8' : '#4338CA';

            if (isAdminRole) {
              roleBg = isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2';
              roleBorder = isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA';
              roleText = isDark ? '#F87171' : '#BE123C';
            } else if (isSubuser) {
              roleBg = isDark ? 'rgba(14, 165, 233, 0.2)' : '#E0F2FE';
              roleBorder = isDark ? 'rgba(14, 165, 233, 0.35)' : '#BAE6FD';
              roleText = isDark ? '#38BDF8' : '#0369A1';
            }

            return (
              <Card
                className="mb-3"
                style={{
                  backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: isDark ? '#2E2E33' : '#E2E8F0',
                  padding: 16,
                  marginBottom: 12,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: isDark ? 0 : 0.05,
                  shadowRadius: 8,
                  elevation: 2,
                }}
              >
                {/* Header Row: Squircle Avatar, Name, Monospace ID Pill, Role Badge */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    marginBottom: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                    {/* 44x44 Squircle Icon */}
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        backgroundColor: isAdminRole
                          ? (isDark ? 'rgba(239, 68, 68, 0.18)' : '#FFF1F2')
                          : isSubuser
                          ? (isDark ? 'rgba(14, 165, 233, 0.18)' : '#E0F2FE')
                          : (isDark ? 'rgba(99, 102, 241, 0.18)' : '#EEF2FF'),
                        borderWidth: 1,
                        borderColor: isAdminRole
                          ? (isDark ? 'rgba(239, 68, 68, 0.3)' : '#FECDD3')
                          : isSubuser
                          ? (isDark ? 'rgba(14, 165, 233, 0.3)' : '#BAE6FD')
                          : (isDark ? 'rgba(99, 102, 241, 0.3)' : '#DBEAFE'),
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 12,
                      }}
                    >
                      {isAdminRole ? (
                        <Shield size={20} color="#E11D48" />
                      ) : (
                        <User size={20} color={isSubuser ? '#0284C7' : '#4F46E5'} />
                      )}
                    </View>

                    <View style={{ flex: 1, justifyContent: 'center' }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: '700',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                          letterSpacing: -0.2,
                        }}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>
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
                            {item.user_id || item._id.substring(item._id.length - 6).toUpperCase()}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* Role Badge */}
                  <View
                    style={{
                      backgroundColor: roleBg,
                      borderWidth: 1,
                      borderColor: roleBorder,
                      borderRadius: 6,
                      paddingHorizontal: 8,
                      paddingVertical: 2.5,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        letterSpacing: 0.5,
                        color: roleText,
                      }}
                    >
                      {roleUpper}
                    </Text>
                  </View>
                </View>

                {/* Contained Middle Specs Box */}
                <View
                  style={{
                    backgroundColor: isDark ? '#18181B' : '#F8FAFC',
                    borderRadius: 14,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    marginVertical: 4,
                    borderWidth: 1,
                    borderColor: isDark ? '#27272A' : '#E2E8F0',
                    gap: 8,
                  }}
                >
                  {(item.hasInspectionAccess || item.canCreateUser || (isSubuser && parentName)) && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {item.hasInspectionAccess && (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                            borderWidth: 1,
                            borderColor: isDark ? '#27272A' : '#A7F3D0',
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                          }}
                        >
                          <ClipboardCheck size={11} color="#059669" />
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#047857' }}>
                            Inspection Access
                          </Text>
                        </View>
                      )}
                      {item.canCreateUser && (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                            borderWidth: 1,
                            borderColor: isDark ? '#27272A' : '#C7D2FE',
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                          }}
                        >
                          <UserCheck size={11} color="#4F46E5" />
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#4338CA' }}>
                            Can Create Subusers
                          </Text>
                        </View>
                      )}
                      {isSubuser && parentName && (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                            borderWidth: 1,
                            borderColor: isDark ? '#27272A' : '#E2E8F0',
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                          }}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>
                            Parent: {parentName}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Scopes */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {item.role === 'Admin' ? (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                          borderWidth: 1,
                          borderColor: isDark ? '#27272A' : '#FECDD3',
                          paddingHorizontal: 8,
                          paddingVertical: 3.5,
                          borderRadius: 6,
                        }}
                      >
                        <ShieldAlert size={11} color="#E11D48" />
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#E11D48' }}>
                          All Pages & Scope
                        </Text>
                      </View>
                    ) : (
                      <>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                            borderWidth: 1,
                            borderColor: isDark ? '#27272A' : '#C7D2FE',
                            paddingHorizontal: 8,
                            paddingVertical: 3.5,
                            borderRadius: 6,
                          }}
                        >
                          <LayoutDashboard size={11} color="#4F46E5" />
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#4F46E5' }}>
                            {countSelectablePages(item.allowedPages)} Pages
                          </Text>
                        </View>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                            borderWidth: 1,
                            borderColor: isDark ? '#27272A' : '#BFDBFE',
                            paddingHorizontal: 8,
                            paddingVertical: 3.5,
                            borderRadius: 6,
                          }}
                        >
                          <FolderGit2 size={11} color="#2563EB" />
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#2563EB' }}>
                            {(item.projects || []).length} Proj
                          </Text>
                        </View>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                            borderWidth: 1,
                            borderColor: isDark ? '#27272A' : '#A7F3D0',
                            paddingHorizontal: 8,
                            paddingVertical: 3.5,
                            borderRadius: 6,
                          }}
                        >
                          <Store size={11} color="#059669" />
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#059669' }}>
                            {(item.stores || []).length} Stores
                          </Text>
                        </View>
                      </>
                    )}
                  </View>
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
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, marginRight: 8 }}>
                    <Mail size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                    <Text
                      style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}
                      numberOfLines={1}
                    >
                      {item.email}
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleEditItem(item)}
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
                    <Edit2 size={12} color="#4F46E5" />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#4F46E5' }}>Edit</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              title={`No ${activeTab === 'users' ? 'Users' : 'Subusers'} Found`}
              description={`No ${activeTab === 'users' ? 'organization users' : 'delegated subuser team accounts'} matched your criteria.`}
              actionTitle={canManageSubusers ? (isAdmin && activeTab === 'users' ? 'Add User' : 'Add Subuser') : undefined}
              onAction={canManageSubusers ? handleOpenAdd : undefined}
            />
          }
        />
      )}

      {/* Primary User Modal */}
      <UserFormModal
        visible={userModalVisible}
        onClose={() => setUserModalVisible(false)}
        user={selectedUser}
        onSuccess={fetchData}
      />

      {/* Subuser Modal */}
      <SubuserFormModal
        visible={subuserModalVisible}
        onClose={() => setSubuserModalVisible(false)}
        subuser={selectedSubuser}
        onSuccess={fetchData}
      />

      {/* Guest User Form Modal (Create & Edit) */}
      <GuestUserFormModal
        visible={guestModalVisible}
        onClose={() => setGuestModalVisible(false)}
        guest={selectedGuest}
        onSuccess={fetchData}
      />

      {/* Extend Guest Access Modal */}
      <ExtendGuestModal
        visible={extendModalVisible}
        onClose={() => setExtendModalVisible(false)}
        guest={guestToExtend}
        onSuccess={fetchData}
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
    fontSize: 11.5,
    textAlign: 'center',
  },
  microBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  microBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
