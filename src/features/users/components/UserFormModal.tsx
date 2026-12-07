import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  StyleSheet,
  Switch,
} from 'react-native';
import {
  Shield,
  Trash2,
  Check,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  FolderGit2,
  Store,
  LayoutDashboard,
  ClipboardCheck,
  UserCheck,
  User as UserIcon,
  X,
} from 'lucide-react-native';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useAppTheme } from '@/context/ThemeContext';
import { UserRecord } from '../types';
import { validateEmail, validateIndianMobile } from '@/utils/validation';
import { userService } from '../services/userService';
import { DynamicFieldsSection } from '@/components/common/DynamicFieldsSection';
import { formService, FormFieldDefinition } from '@/services/formService';
import { projectService } from '@/features/projects/services/projectService';
import { storeService } from '@/features/stores/services/storeService';
import {
  ADMIN_ALL_ALLOWED_PAGES,
  ALL_PAGE_PERMISSIONS as ALL_PAGES,
  hasPageAccess,
  isScannerPage,
  normalizeAllowedPages,
} from '@/utils/permissions';

interface UserFormModalProps {
  visible: boolean;
  onClose: () => void;
  user: UserRecord | null;
  onSuccess: () => void;
}

const ROLES = ['Admin', 'User'] as const;

const ROLE_DESCRIPTIONS: Record<string, string> = {
  Admin: 'Full system & RBAC access',
  User: 'Standard equipment & inventory',
};

export const UserFormModal: React.FC<UserFormModalProps> = ({
  visible,
  onClose,
  user,
  onSuccess,
}) => {
  const { theme, isDark } = useAppTheme();
  const isEdit = Boolean(user);

  const [name, setName] = useState('');
  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [phonenumber, setPhonenumber] = useState('');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [role, setRole] = useState<'Admin' | 'User'>('User');
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [allowedPages, setAllowedPages] = useState<string[]>([]);
  const [hasInspectionAccess, setHasInspectionAccess] = useState(false);
  const [canCreateUser, setCanCreateUser] = useState(false);
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [selectedStores, setSelectedStores] = useState<string[]>([]);
  const [allProjects, setAllProjects] = useState<any[]>([]);
  const [allStores, setAllStores] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [allFormFields, setAllFormFields] = useState<FormFieldDefinition[] | null>(null);
  const [dynamicFieldsSchema, setDynamicFieldsSchema] = useState<FormFieldDefinition[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Fetch form definition from Forms Management whenever modal opens
  useEffect(() => {
    if (!visible) return;
    let isMounted = true;
    async function loadFormSchema() {
      try {
        const schema = await formService.getFormBySlug('user-admin-form');
        if (isMounted && schema && Array.isArray(schema.fields)) {
          const clean = schema.fields.filter(
            (f) => f.name !== 'password' && f.id !== 'password'
          );
          setAllFormFields(clean);
        }
      } catch (err) {
        // Fallback silently if schema cannot be fetched
      }
    }
    loadFormSchema();
    return () => {
      isMounted = false;
    };
  }, [visible]);

  // Fetch available projects and stores
  useEffect(() => {
    if (!visible) return;
    let isMounted = true;
    async function loadScopeData() {
      try {
        setLoadingData(true);
        const [projRes, storeRes] = await Promise.all([
          projectService.getProjects().catch(() => []),
          storeService.getStores().catch(() => []),
        ]);
        if (isMounted) {
          setAllProjects(Array.isArray(projRes) ? projRes : (projRes as any)?.data || []);
          setAllStores(Array.isArray(storeRes) ? storeRes : (storeRes as any)?.data || []);
        }
      } finally {
        if (isMounted) setLoadingData(false);
      }
    }
    loadScopeData();
    return () => {
      isMounted = false;
    };
  }, [visible]);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setUserId(user.user_id || '');
      setEmail(user.email || '');
      setPhonenumber(user.phonenumber || user.phone || '');
      setStatus((user.status as any) === 'Inactive' ? 'Inactive' : 'Active');
      setRole(user.role === 'Admin' ? 'Admin' : 'User');
      setRoleDropdownOpen(false);

      const rawPages = Array.isArray(user.allowedPages) && user.allowedPages.length > 0
        ? normalizeAllowedPages(user.allowedPages).filter((p) => p !== '/stores' && p !== '/tools')
        : ['/dashboard', '/projects'];
      const initialPages = Array.from(new Set([...rawPages, '/qr-scanner']));
      setAllowedPages(initialPages);
      setHasInspectionAccess(Boolean(user.hasInspectionAccess));
      setCanCreateUser(Boolean(user.canCreateUser));
      const loadedProjs = (user.projects || []).map((p: any) => typeof p === 'object' ? p._id : p);
      setSelectedProjects(loadedProjs);
      if (loadedProjs.length > 0 && !initialPages.includes('/projects')) {
        setAllowedPages([...initialPages, '/projects']);
      }
      setSelectedStores((user.stores || []).map((s: any) => typeof s === 'object' ? s._id : s));

      const raw = user as any;
      const initialCustom: Record<string, any> = { ...raw };
      if (raw.customFields && typeof raw.customFields === 'object') {
        Object.assign(initialCustom, raw.customFields);
      }
      setCustomFields(initialCustom);
    } else {
      setName('');
      setUserId('');
      setEmail('');
      setPhonenumber('');
      setStatus('Active');
      setRole('User');
      setRoleDropdownOpen(false);
      setAllowedPages(['/qr-scanner', '/dashboard', '/projects']);
      setHasInspectionAccess(false);
      setCanCreateUser(false);
      setSelectedProjects([]);
      setSelectedStores([]);
      setCustomFields({});
    }
  }, [user, visible]);

  const togglePage = (url: string) => {
    if (isScannerPage(url)) {
      Alert.alert('Always Granted', 'QR Scanner is permanently granted to all users and cannot be disabled.');
      return;
    }
    const isCurrentlySelected = allowedPages.includes(url);
    if (url === '/projects' && isCurrentlySelected) {
      setSelectedProjects([]);
      setSelectedStores([]);
    }
    setAllowedPages((prev) =>
      prev.includes(url) ? prev.filter((p) => p !== url) : [...prev, url]
    );
  };

  const toggleSelectAllPages = () => {
    const nonScannerPages = ALL_PAGES.filter((p) => !isScannerPage(p.url));
    const allGranted = nonScannerPages.every((p) => hasPageAccess(allowedPages, p.url));
    if (allGranted) {
      setAllowedPages(['/qr-scanner']);
      setSelectedProjects([]);
      setSelectedStores([]);
    } else {
      setAllowedPages(Array.from(new Set([...ALL_PAGES.map((p) => p.url), '/qr-scanner'])));
    }
  };

  const toggleProject = (id: string) => {
    setSelectedProjects((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((p) => p !== id) : [...prev, id];
      if (!exists && next.length > 0) {
        setAllowedPages((pages) => (pages.includes('/projects') ? pages : [...pages, '/projects']));
      }
      return next;
    });
  };

  const toggleStore = (id: string) => {
    setSelectedStores((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  // Filter stores belonging strictly to currently selected projects (matches Web UserAccessPage)
  const availableStoresForProjects = useMemo(() => {
    if (selectedProjects.length === 0) return [];
    return allStores.filter((s) => {
      const pId = s.projectId || (s.project && typeof s.project === 'object' ? s.project._id : s.project);
      return selectedProjects.includes(String(pId));
    });
  }, [allStores, selectedProjects]);

  // Automatically prune any selected stores that do not belong to selected projects
  useEffect(() => {
    const availableStoreIds = availableStoresForProjects.map((s) => String(s._id));
    setSelectedStores((prev) =>
      prev.filter((id) => availableStoreIds.includes(String(id)))
    );
  }, [availableStoresForProjects]);

  // Determine whether fields exist and whether they are required in Forms Management schema
  const hasNameField = allFormFields
    ? allFormFields.some((f) => f.name?.toLowerCase() === 'name')
    : true;
  const nameField = allFormFields?.find((f) => f.name?.toLowerCase() === 'name');
  const isNameRequired = nameField
    ? Boolean(nameField.required || nameField.validations?.some((v: any) => v.type === 'required'))
    : true;

  const hasUserIdField = allFormFields
    ? allFormFields.some((f) => f.name?.toLowerCase() === 'user_id')
    : true;
  const userIdField = allFormFields?.find((f) => f.name?.toLowerCase() === 'user_id');
  const isUserIdRequired = userIdField
    ? Boolean(userIdField.required || userIdField.validations?.some((v: any) => v.type === 'required'))
    : true;

  const hasPhoneField = allFormFields
    ? allFormFields.some((f) => f.name?.toLowerCase() === 'phonenumber' || f.name?.toLowerCase() === 'phone')
    : true;
  const phoneField = allFormFields?.find(
    (f) => f.name?.toLowerCase() === 'phonenumber' || f.name?.toLowerCase() === 'phone'
  );
  const isPhoneRequired = phoneField
    ? Boolean(phoneField.required || phoneField.validations?.some((v: any) => v.type === 'required'))
    : true;

  const hasEmailField = allFormFields
    ? allFormFields.some((f) => f.name?.toLowerCase() === 'email')
    : true;
  const emailField = allFormFields?.find((f) => f.name?.toLowerCase() === 'email');
  const isEmailRequired = emailField
    ? Boolean(emailField.required || emailField.validations?.some((v: any) => v.type === 'required'))
    : true;

  // Account Status: Only shown if present in the Forms Management schema
  const hasStatusField = allFormFields
    ? allFormFields.some((f) => f.name?.toLowerCase() === 'status' || f.id?.toLowerCase() === 'status')
    : false;
  const statusField = allFormFields?.find(
    (f) => f.name?.toLowerCase() === 'status' || f.id?.toLowerCase() === 'status'
  );
  const isStatusRequired = statusField
    ? Boolean(statusField.required || statusField.validations?.some((v: any) => v.type === 'required'))
    : false;

  const hasRoleField = allFormFields
    ? allFormFields.some((f) => f.name?.toLowerCase() === 'role' || f.id?.toLowerCase() === 'role')
    : true;
  const roleField = allFormFields?.find(
    (f) => f.name?.toLowerCase() === 'role' || f.id?.toLowerCase() === 'role'
  );
  const isRoleRequired = roleField
    ? Boolean(roleField.required || roleField.validations?.some((v: any) => v.type === 'required'))
    : true;

  const handleSubmit = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (hasNameField && isNameRequired && !name.trim()) {
      Alert.alert('Required Field', 'Please enter full name.');
      return;
    }

    if (hasUserIdField && isUserIdRequired && !userId.trim()) {
      Alert.alert('Required Field', 'User ID is required for registration.');
      return;
    }

    if (hasEmailField) {
      if (isEmailRequired && !cleanEmail) {
        Alert.alert('Required Field', 'Please enter email address.');
        return;
      }
      if (cleanEmail) {
        const emailCheck = validateEmail(cleanEmail);
        if (!emailCheck.isValid) {
          Alert.alert(
            'Invalid Email',
            emailCheck.error || "Email address must contain '@' and '.'."
          );
          return;
        }
      }
    }

    if (hasPhoneField) {
      if (isPhoneRequired && !phonenumber.trim()) {
        Alert.alert('Required Field', 'Please enter a valid phone number.');
        return;
      }
      if (phonenumber.trim()) {
        const phoneCheck = validateIndianMobile(phonenumber.trim(), 'Phone Number');
        if (!phoneCheck.isValid) {
          Alert.alert('Invalid Phone Number', phoneCheck.error || 'Must be a 10-digit Indian phone number.');
          return;
        }
      }
    }

    // Validate any custom fields configured as required in Forms Management
    for (const field of dynamicFieldsSchema) {
      const isRequired = field.required || field.validations?.some((v: any) => v.type === 'required');
      const val = customFields[field.name];
      if (isRequired && (val === undefined || val === null || (typeof val === 'string' && val.trim() === ''))) {
        Alert.alert('Required Field', `Please enter ${field.label}.`);
        return;
      }
    }

    try {
      setSubmitting(true);
      const payload: any = {
        ...customFields,
        name: name.trim(),
        user_id: userId.trim().toUpperCase(),
        email: cleanEmail,
        phonenumber: phonenumber.trim(),
        role: hasRoleField ? role : 'User',
        status: hasStatusField ? status : 'Active',
      };

      const baseAllowed = normalizeAllowedPages(allowedPages).filter(
        (p) => p !== '/stores' && p !== '/tools'
      );
      const hasProj = baseAllowed.includes('/projects');
      const finalAllowed = Array.from(
        new Set([
          ...baseAllowed,
          ...(hasProj ? ['/stores', '/tools'] : []),
          '/qr-scanner',
          '/scanner',
        ])
      );
      if (role === 'Admin') {
        payload.allowedPages = [...ADMIN_ALL_ALLOWED_PAGES];
        payload.projects = [];
        payload.stores = [];
        payload.hasInspectionAccess = true;
        payload.canCreateUser = true;
      } else {
        payload.allowedPages = finalAllowed;
        payload.projects = selectedProjects;
        payload.stores = selectedStores;
        payload.hasInspectionAccess = hasInspectionAccess;
        payload.canCreateUser = canCreateUser;
      }

      if (isEdit && user) {
        await userService.updateUser(user._id, payload);
        Alert.alert('Success', 'User profile updated successfully.');
      } else {
        await userService.createUser(payload);
        Alert.alert('Success', 'New user registered successfully.');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      Alert.alert(
        'Save Failed',
        err?.response?.data?.message || err?.message || 'Could not save user record.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    if (!user) return;
    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete user "${user.name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await userService.deleteUser(user._id);
              Alert.alert('User Deleted', 'The user account has been removed.');
              onSuccess();
              onClose();
            } catch (err: any) {
              Alert.alert(
                'Delete Failed',
                err?.response?.data?.message || err?.message || 'Could not delete user.'
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const grantedPagesCount = ALL_PAGES.filter(
    (p) => isScannerPage(p.url) || hasPageAccess(allowedPages, p.url)
  ).length;

  return (
    <Modal visible={visible} onClose={onClose}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Header (Matches Subuser UI format) */}
        <View style={styles.header}>
          <View
            style={[
              styles.iconBox,
              { backgroundColor: isDark ? 'rgba(79, 70, 229, 0.2)' : '#EEF2FF' },
            ]}
          >
            <Shield size={22} color="#4F46E5" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>
              {isEdit ? (user?.name ? `Edit User: ${user.name}` : 'Edit User / Admin') : 'Create User / Admin'}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Configure user profile, role-based access control, pages, and store inventory scope.
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={[styles.closeBtn, { backgroundColor: isDark ? '#2E2E33' : '#F1F5F9' }]}
          >
            <X size={16} color="#64748B" />
          </TouchableOpacity>
        </View>

        {/* Section 1: User Profile & Credentials */}
        <View
          style={[
            styles.cardSection,
            {
              backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
              borderColor: isDark ? '#2E2E33' : '#E2E8F0',
            },
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <UserIcon size={16} color="#4F46E5" />
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              User Profile & Credentials
            </Text>
          </View>

          <View style={{ gap: 10 }}>
            {/* Full Name */}
            {hasNameField && (
              <Input
                label={`Full Name ${isNameRequired ? '*' : ''}`}
                placeholder="e.g. Rajesh Kumar"
                value={name}
                onChangeText={setName}
              />
            )}

            {/* User ID & Phone Number */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {hasUserIdField && (
                <View style={{ flex: 1 }}>
                  <Input
                    label={`User ID ${isUserIdRequired ? '*' : ''}`}
                    placeholder="e.g. USER-1049"
                    value={userId}
                    onChangeText={setUserId}
                    autoCapitalize="characters"
                    editable={!isEdit}
                  />
                </View>
              )}
              {hasPhoneField && (
                <View style={{ flex: 1 }}>
                  <Input
                    label={`Phone Number ${isPhoneRequired ? '*' : ''}`}
                    placeholder="e.g. 9876543210"
                    value={phonenumber}
                    onChangeText={(text) => setPhonenumber(text.replace(/\D/g, '').slice(0, 10))}
                    maxLength={10}
                    keyboardType="phone-pad"
                  />
                </View>
              )}
            </View>

            {/* Email Address */}
            {hasEmailField && (
              <Input
                label={`Email Address (Login Username) ${isEmailRequired ? '*' : ''}`}
                placeholder="name@larsentoubro.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            )}

            {/* Account Status */}
            {hasStatusField && (
              <View style={{ marginTop: 2 }}>
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    textTransform: 'uppercase',
                    color: isDark ? '#CBD5E1' : '#334155',
                    letterSpacing: 0.5,
                    marginBottom: 6,
                  }}
                >
                  Account Status {isStatusRequired ? '*' : ''}
                </Text>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setStatus('Active')}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: status === 'Active' ? '#10B981' : isDark ? '#2E2E33' : '#E2E8F0',
                      backgroundColor:
                        status === 'Active'
                          ? isDark
                            ? 'rgba(16, 185, 129, 0.15)'
                            : '#ECFDF5'
                          : isDark
                          ? '#1E1E1E'
                          : '#FFFFFF',
                    }}
                  >
                    <CheckCircle2 size={16} color={status === 'Active' ? '#10B981' : '#94A3B8'} />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: status === 'Active' ? '700' : '500',
                        color:
                          status === 'Active'
                            ? isDark
                              ? '#A7F3D0'
                              : '#065F46'
                            : isDark
                            ? '#94A3B8'
                            : '#64748B',
                      }}
                    >
                      Active
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setStatus('Inactive')}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: status === 'Inactive' ? '#F43F5E' : isDark ? '#2E2E33' : '#E2E8F0',
                      backgroundColor:
                        status === 'Inactive'
                          ? isDark
                            ? 'rgba(244, 63, 94, 0.15)'
                            : '#FFF1F2'
                          : isDark
                          ? '#1E1E1E'
                          : '#FFFFFF',
                    }}
                  >
                    <XCircle size={16} color={status === 'Inactive' ? '#F43F5E' : '#94A3B8'} />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: status === 'Inactive' ? '700' : '500',
                        color:
                          status === 'Inactive'
                            ? isDark
                              ? '#FDA4AF'
                              : '#9F1239'
                            : isDark
                            ? '#94A3B8'
                            : '#64748B',
                      }}
                    >
                      Inactive
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* System Role Dropdown */}
            {hasRoleField && (
              <View style={{ marginTop: 2 }}>
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    textTransform: 'uppercase',
                    color: isDark ? '#CBD5E1' : '#334155',
                    letterSpacing: 0.5,
                    marginBottom: 6,
                  }}
                >
                  System Role (RBAC) {isRoleRequired ? '*' : ''}
                </Text>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setRoleDropdownOpen((prev) => !prev)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderColor: roleDropdownOpen ? '#4F46E5' : isDark ? '#2E2E33' : '#E2E8F0',
                    backgroundColor: isDark ? '#262626' : '#FFFFFF',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        backgroundColor: isDark ? 'rgba(79, 70, 229, 0.2)' : '#EEF2FF',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Shield size={16} color="#4F46E5" />
                    </View>
                    <View>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                        {role}
                      </Text>
                      <Text style={{ fontSize: 11, color: theme.textSecondary }}>
                        {ROLE_DESCRIPTIONS[role]}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 6,
                        backgroundColor: isDark ? '#2E2E33' : '#F1F5F9',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>
                        Select
                      </Text>
                    </View>
                    {roleDropdownOpen ? (
                      <ChevronUp size={16} color="#64748B" />
                    ) : (
                      <ChevronDown size={16} color="#64748B" />
                    )}
                  </View>
                </TouchableOpacity>

                {/* Dropdown Menu Options */}
                {roleDropdownOpen && (
                  <View
                    style={{
                      marginTop: 6,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: isDark ? '#2E2E33' : '#CBD5E1',
                      backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                      overflow: 'hidden',
                      elevation: 6,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.15,
                      shadowRadius: 8,
                    }}
                  >
                    {ROLES.map((r, index) => {
                      const isSelected = role === r;
                      return (
                        <TouchableOpacity
                          key={r}
                          activeOpacity={0.7}
                          onPress={() => {
                            setRole(r);
                            setRoleDropdownOpen(false);
                          }}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            paddingHorizontal: 14,
                            paddingVertical: 10,
                            borderBottomWidth: index === ROLES.length - 1 ? 0 : 1,
                            borderBottomColor: isDark ? '#2E2E33' : '#F1F5F9',
                            backgroundColor: isSelected
                              ? isDark
                                ? 'rgba(79, 70, 229, 0.15)'
                                : '#EEF2FF'
                              : 'transparent',
                          }}
                        >
                          <View>
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: isSelected ? '700' : '500',
                                color: isSelected ? '#4F46E5' : theme.text,
                              }}
                            >
                              {r}
                            </Text>
                            <Text style={{ fontSize: 10.5, color: theme.textSecondary }}>
                              {ROLE_DESCRIPTIONS[r]}
                            </Text>
                          </View>
                          {isSelected && (
                            <View
                              style={{
                                width: 20,
                                height: 20,
                                borderRadius: 10,
                                backgroundColor: '#4F46E5',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Check size={12} color="#FFFFFF" strokeWidth={3} />
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Role Description Note */}
                <View
                  style={{
                    marginTop: 8,
                    padding: 10,
                    borderRadius: 10,
                    backgroundColor: isDark ? '#262626' : '#F8FAFC',
                    borderWidth: 1,
                    borderColor: isDark ? '#2E2E33' : '#E2E8F0',
                  }}
                >
                  {role === 'Admin' ? (
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '500',
                        color: isDark ? '#60A5FA' : '#2563EB',
                      }}
                    >
                      <Text style={{ fontWeight: '700' }}>Admin: </Text>
                      Unrestricted access across all Projects, Stores, Tools, Reports, and System Settings.
                    </Text>
                  ) : (
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '500',
                        color: isDark ? '#94A3B8' : '#64748B',
                      }}
                    >
                      <Text style={{ fontWeight: '700' }}>User: </Text>
                      Standard access scope governed by assigned Projects, Stores, and Page Permissions.
                    </Text>
                  )}
                </View>
              </View>
            )}

            {/* Dynamic Custom Fields configured in Forms Management */}
            <DynamicFieldsSection
              slug="user-admin-form"
              values={customFields}
              onChange={(key, val) => setCustomFields((prev) => ({ ...prev, [key]: val }))}
              onFieldsLoaded={setDynamicFieldsSchema}
              excludeFieldNames={['name', 'user_id', 'email', 'phonenumber', 'phone', 'role', 'status', 'password']}
            />
          </View>
        </View>

        {/* Section 2: Allowed Pages Hierarchy (Matches Subuser UI format) */}
        {role === 'User' && (
          <View
            style={[
              styles.cardSection,
              {
                backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                borderColor: isDark ? '#2E2E33' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sectionHeaderBetween}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <LayoutDashboard size={16} color="#4F46E5" />
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Allowed Pages ({grantedPagesCount} of {ALL_PAGES.length} Granted)
                  </Text>
                </View>
                <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                  Select which application pages and modules this user is authorized to access.
                </Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={toggleSelectAllPages}
                style={[
                  styles.miniActionBtn,
                  {
                    backgroundColor: isDark ? '#262626' : '#F1F5F9',
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text style={[styles.miniActionText, { color: theme.primary }]}>
                  {ALL_PAGES.filter((p) => !isScannerPage(p.url)).every((p) => hasPageAccess(allowedPages, p.url))
                    ? 'Revoke All'
                    : 'Grant All'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.pagesGrid}>
              {ALL_PAGES.map((page) => {
                const isScanner = isScannerPage(page.url);
                const isChecked = isScanner || hasPageAccess(allowedPages, page.url);
                return (
                  <TouchableOpacity
                    key={page.url}
                    activeOpacity={isScanner ? 1 : 0.7}
                    onPress={() => togglePage(page.url)}
                    style={[
                      styles.pageCard,
                      {
                        backgroundColor: isChecked
                          ? isDark
                            ? 'rgba(79, 70, 229, 0.18)'
                            : '#EEF2FF'
                          : isDark
                          ? '#0F172A'
                          : '#FFFFFF',
                        borderColor: isChecked ? (isScanner ? '#10B981' : '#4F46E5') : theme.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkboxSquare,
                        {
                          backgroundColor: isChecked ? (isScanner ? '#10B981' : '#4F46E5') : 'transparent',
                          borderColor: isChecked ? (isScanner ? '#10B981' : '#4F46E5') : '#94A3B8',
                        },
                      ]}
                    >
                      {isChecked && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text
                          style={[
                            styles.pageCardTitle,
                            {
                              color: isChecked ? '#4F46E5' : theme.text,
                              fontWeight: isChecked ? '700' : '600',
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {page.title}
                        </Text>
                        {isScanner && (
                          <View
                            style={{
                              backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5',
                              paddingHorizontal: 4,
                              paddingVertical: 1,
                              borderRadius: 4,
                              marginLeft: 4,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 8.5,
                                fontWeight: '700',
                                color: isDark ? '#6EE7B7' : '#065F46',
                              }}
                            >
                              Always
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.pageCardDesc, { color: theme.textSecondary }]} numberOfLines={1}>
                        {isScanner ? 'Permanently granted to all users' : page.desc}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Section 3: Operational & Action Permissions (Matches Subuser UI format) */}
        {role === 'User' && (
          <View
            style={[
              styles.cardSection,
              {
                backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                borderColor: isDark ? '#2E2E33' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <ClipboardCheck size={16} color="#059669" />
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Operational & Action Permissions
              </Text>
            </View>

            <View style={{ gap: 10 }}>
              {/* Tool Inspection Access */}
              <View
                style={[
                  styles.inspectionBox,
                  {
                    backgroundColor: hasInspectionAccess
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.12)'
                        : '#ECFDF5'
                      : isDark
                      ? '#262626'
                      : '#F8FAFC',
                    borderColor: hasInspectionAccess ? '#10B981' : theme.border,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1, marginRight: 10 }}>
                  <View
                    style={[
                      styles.smallIconBox,
                      {
                        backgroundColor: hasInspectionAccess ? '#D1FAE5' : isDark ? '#2E2E33' : '#E2E8F0',
                      },
                    ]}
                  >
                    <ClipboardCheck size={16} color={hasInspectionAccess ? '#059669' : '#64748B'} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                        Tool Inspection Access
                      </Text>
                      {hasInspectionAccess && (
                        <View style={styles.enabledBadge}>
                          <Text style={styles.enabledBadgeText}>Active</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 2 }}>
                      Allows user to conduct tool inspections & record Pass/Fail status.
                    </Text>
                  </View>
                </View>

                <Switch
                  value={hasInspectionAccess}
                  onValueChange={setHasInspectionAccess}
                  trackColor={{ false: '#94A3B8', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {/* Create & Manage Subusers */}
              <View
                style={[
                  styles.inspectionBox,
                  {
                    backgroundColor: canCreateUser
                      ? isDark
                        ? 'rgba(79, 70, 229, 0.12)'
                        : '#EEF2FF'
                      : isDark
                      ? '#262626'
                      : '#F8FAFC',
                    borderColor: canCreateUser ? '#4F46E5' : theme.border,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1, marginRight: 10 }}>
                  <View
                    style={[
                      styles.smallIconBox,
                      {
                        backgroundColor: canCreateUser ? '#EEF2FF' : isDark ? '#2E2E33' : '#E2E8F0',
                      },
                    ]}
                  >
                    <UserCheck size={16} color={canCreateUser ? '#4F46E5' : '#64748B'} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                        Create & Manage Subusers
                      </Text>
                      {canCreateUser && (
                        <View style={[styles.enabledBadge, { backgroundColor: 'rgba(79, 70, 229, 0.2)' }]}>
                          <Text style={[styles.enabledBadgeText, { color: '#4F46E5' }]}>Active</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 2 }}>
                      Allows this user to create and manage their own subuser team accounts.
                    </Text>
                  </View>
                </View>

                <Switch
                  value={canCreateUser}
                  onValueChange={setCanCreateUser}
                  trackColor={{ false: '#94A3B8', true: '#4F46E5' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          </View>
        )}

        {/* Section 4: Inventory Scope - Projects & Stores */}
        {role === 'User' && (
          <View
            style={[
              styles.cardSection,
              {
                backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                borderColor: isDark ? '#2E2E33' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sectionHeaderBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <FolderGit2 size={16} color="#4F46E5" />
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Inventory Scope (Projects & Stores)
                </Text>
              </View>
              {loadingData && <ActivityIndicator size="small" color={theme.primary} />}
            </View>

            {/* Assigned Projects Scope */}
            <View style={{ marginTop: 4 }}>
              <Text style={[styles.subScopeTitle, { color: theme.text }]}>
                Assigned Projects ({selectedProjects.length} of {allProjects.length} Selected)
              </Text>
              <View style={styles.pillsWrap}>
                {allProjects.map((p) => {
                  const isSel = selectedProjects.includes(p._id);
                  return (
                    <TouchableOpacity
                      key={p._id}
                      activeOpacity={0.7}
                      onPress={() => toggleProject(p._id)}
                      style={[
                        styles.scopePill,
                        {
                          backgroundColor: isSel
                            ? '#4F46E5'
                            : isDark
                            ? '#262626'
                            : '#F8FAFC',
                          borderColor: isSel ? '#4F46E5' : theme.border,
                        },
                      ]}
                    >
                      <FolderGit2 size={12} color={isSel ? '#FFFFFF' : '#64748B'} />
                      <Text
                        style={[
                          styles.scopePillText,
                          {
                            color: isSel ? '#FFFFFF' : theme.text,
                            fontWeight: isSel ? '700' : '500',
                          },
                        ]}
                      >
                        {p.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {allProjects.length === 0 && (
                  <Text style={{ fontSize: 11, fontStyle: 'italic', color: theme.textSecondary }}>
                    No projects available.
                  </Text>
                )}
              </View>
            </View>

            {/* Assigned Stores Scope (Only shown when at least one project is selected) */}
            {selectedProjects.length > 0 && (
            <View
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTopWidth: 1,
                borderColor: isDark ? '#2E2E33' : '#F1F5F9',
              }}
            >
              <Text style={[styles.subScopeTitle, { color: theme.text }]}>
                Assigned Stores ({selectedStores.length} of {availableStoresForProjects.length} Selected)
              </Text>
              <View style={styles.pillsWrap}>
                {availableStoresForProjects.length === 0 ? (
                  <Text style={{ fontSize: 11, fontStyle: 'italic', color: theme.textSecondary }}>
                    No stores available under the selected project(s).
                  </Text>
                ) : (
                  availableStoresForProjects.map((s) => {
                    const isSel = selectedStores.includes(s._id);
                    return (
                      <TouchableOpacity
                        key={s._id}
                        activeOpacity={0.7}
                        onPress={() => toggleStore(s._id)}
                        style={[
                          styles.scopePill,
                          {
                            backgroundColor: isSel
                              ? '#059669'
                              : isDark
                              ? '#262626'
                              : '#F8FAFC',
                            borderColor: isSel ? '#059669' : theme.border,
                          },
                        ]}
                      >
                        <Store size={12} color={isSel ? '#FFFFFF' : '#64748B'} />
                        <Text
                          style={[
                            styles.scopePillText,
                            {
                              color: isSel ? '#FFFFFF' : theme.text,
                              fontWeight: isSel ? '700' : '500',
                            },
                          ]}
                        >
                          {s.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            </View>
            )}
          </View>
        )}

        {/* Action Buttons */}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {isEdit && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleDelete}
              disabled={deleting || submitting}
              style={[styles.deleteBtn, { backgroundColor: '#FEE2E2' }]}
            >
              {deleting ? (
                <ActivityIndicator size="small" color="#DC2626" />
              ) : (
                <Trash2 size={16} color="#DC2626" />
              )}
            </TouchableOpacity>
          )}

          <Button
            title="Cancel"
            variant="outline"
            onPress={onClose}
            disabled={submitting}
            style={{ flex: 1 }}
          />

          <Button
            title={submitting ? 'Saving...' : isEdit ? 'Update User / Admin' : 'Create User / Admin'}
            onPress={handleSubmit}
            disabled={submitting}
            style={{ flex: 1.5, backgroundColor: '#4F46E5' }}
          />
        </View>
      </ScrollView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16.5,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardSection: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.2)',
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.2)',
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 10.5,
    marginTop: 2,
    lineHeight: 14,
  },
  miniActionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  miniActionText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  emptyBox: {
    padding: 12,
    borderRadius: 10,
  },
  pagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pageCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  checkboxSquare: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageCardTitle: {
    fontSize: 11.5,
  },
  pageCardDesc: {
    fontSize: 9.5,
    marginTop: 1,
  },
  inspectionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  smallIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enabledBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  enabledBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#059669',
  },
  subScopeTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  scopePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  scopePillText: {
    fontSize: 11,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default UserFormModal;
