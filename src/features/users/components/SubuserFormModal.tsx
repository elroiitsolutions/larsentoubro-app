import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  UserPlus,
  User as UserIcon,
  Shield,
  Key,
  FolderGit2,
  Store,
  Check,
  ClipboardCheck,
  Trash2,
  AlertCircle,
  LayoutDashboard,
  ShieldCheck,
  FileText,
  UploadCloud,
  ChevronRight,
} from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  DocumentAttachmentSection,
  QueuedDocument,
  buildDocumentFormData,
} from '@/components/common/DocumentAttachmentSection';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuthStore } from '@/features/auth/store/authStore';
import { projectService } from '@/features/projects/services/projectService';
import { storeService } from '@/features/stores/services/storeService';
import { userService } from '../services/userService';
import { UserDocument, UserRecord } from '../types';
import { validateEmail } from '@/utils/validation';
import {
  SUBUSER_ELIGIBLE_PAGES as ALL_POSSIBLE_PAGES,
  hasPageAccess,
  isScannerPage,
  normalizeAllowedPages,
} from '@/utils/permissions';

const SUBUSER_DOCUMENT_CATEGORIES = [
  'Aadhaar Card',
  'PAN Card',
  'Voter ID',
  'Driving License',
  'Passport',
  'Employment Contract',
  'Police Verification',
  'Trade License',
  'Other',
];

interface SubuserFormModalProps {
  visible: boolean;
  onClose: () => void;
  subuser: UserRecord | null;
  onSuccess: () => void;
}

export const SubuserFormModal: React.FC<SubuserFormModalProps> = ({
  visible,
  onClose,
  subuser,
  onSuccess,
}) => {
  const { theme, isDark } = useAppTheme();
  const { user: currentUser } = useAuthStore();
  const isEdit = Boolean(subuser);

  const [activeTab, setActiveTab] = useState<'details' | 'documents'>('details');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [userId, setUserId] = useState('');
  const [phone, setPhone] = useState('');
  const [allowedPages, setAllowedPages] = useState<string[]>([]);
  const [hasInspectionAccess, setHasInspectionAccess] = useState(false);
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [selectedStores, setSelectedStores] = useState<string[]>([]);

  // Documents State
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [queuedDocuments, setQueuedDocuments] = useState<QueuedDocument[]>([]);
  const [docCategory, setDocCategory] = useState<string>('Aadhaar Card');
  const [docTitle, setDocTitle] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [allProjects, setAllProjects] = useState<any[]>([]);
  const [allStores, setAllStores] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Load projects and stores from API
  useEffect(() => {
    if (!visible) return;

    const loadData = async () => {
      setLoadingData(true);
      try {
        const [projRes, storeRes] = await Promise.all([
          projectService.getProjects().catch(() => []),
          storeService.getStores().catch(() => []),
        ]);
        setAllProjects(Array.isArray(projRes) ? projRes : (projRes as any)?.data || []);
        setAllStores(Array.isArray(storeRes) ? storeRes : (storeRes as any)?.data || []);
      } catch (err) {
        console.warn('Failed to load project/store scope options:', err);
      } finally {
        setLoadingData(false);
      }
    };

    loadData();
  }, [visible]);

  // Check if a page path is authorized by parent user account
  const isPageAuthorizedByParent = useCallback(
    (pageUrl: string) => {
      if (isScannerPage(pageUrl)) return true; // ALWAYS AUTHORIZED FOR ALL SUBUSERS
      if (pageUrl === '/users') return false; // Subusers can never manage users
      if (currentUser?.role === 'Admin') return true;
      return hasPageAccess(currentUser?.allowedPages, pageUrl);
    },
    [currentUser]
  );

  // Compute pages strictly authorized under parent account (matches web)
  const parentAllowedPages = useMemo(() => {
    if (currentUser?.role === 'Admin') {
      return ALL_POSSIBLE_PAGES;
    }
    return ALL_POSSIBLE_PAGES.filter((p) => isPageAuthorizedByParent(p.url));
  }, [currentUser, isPageAuthorizedByParent]);

  // Compute inspection access strictly authorized under parent account
  const parentHasInspection = Boolean(
    currentUser?.role === 'Admin' || (currentUser as any)?.hasInspectionAccess
  );

  // Compute projects strictly authorized under parent account (matches web)
  const parentAllowedProjects = useMemo(() => {
    if (currentUser?.role === 'Admin') return allProjects;
    const myProjIds = (currentUser?.projects || []).map((p: any) =>
      typeof p === 'object' ? p._id : p
    );
    return allProjects.filter((p) => myProjIds.includes(p._id));
  }, [allProjects, currentUser]);

  // Compute stores strictly authorized under parent account and within allowed projects (matches web)
  const parentAllowedStores = useMemo(() => {
    const allowedProjIds = parentAllowedProjects.map((p) => p._id);
    let stores = allStores.filter((s) => {
      const pId = s.projectId || (s.project && typeof s.project === 'object' ? s.project._id : s.project);
      return allowedProjIds.includes(String(pId));
    });
    if (currentUser?.role !== 'Admin') {
      const myStoreIds = (currentUser?.stores || []).map((s: any) =>
        typeof s === 'object' ? s._id : s
      );
      stores = stores.filter((s) => myStoreIds.includes(String(s._id)));
    }
    return stores;
  }, [allStores, parentAllowedProjects, currentUser]);

  // Compute stores strictly authorized within the subuser's selected projects
  const availableSubuserStores = useMemo(() => {
    if (selectedProjects.length === 0) return [];
    return parentAllowedStores.filter((s) => {
      const pId = s.projectId || (s.project && typeof s.project === 'object' ? s.project._id : s.project);
      return selectedProjects.includes(String(pId));
    });
  }, [parentAllowedStores, selectedProjects]);

  // Automatically prune any selected stores that do not belong to selected projects
  useEffect(() => {
    const availableStoreIds = availableSubuserStores.map((s) => String(s._id));
    setSelectedStores((prev) =>
      prev.filter((id) => availableStoreIds.includes(String(id)))
    );
  }, [availableSubuserStores]);

  // Initialize or reset form state
  useEffect(() => {
    if (!visible) return;
    setActiveTab('details');
    setSelectedFile(null);
    setDocTitle('');
    setDocCategory('Aadhaar Card');
    setQueuedDocuments([]);

    if (subuser) {
      setName(subuser.name || '');
      setEmail(subuser.email || '');
      setUserId(subuser.user_id || '');
      setPhone(subuser.phonenumber || subuser.phone || '');
      setDocuments(Array.isArray(subuser.documents) ? subuser.documents : []);
      
      const rawPages = Array.isArray(subuser.allowedPages)
        ? normalizeAllowedPages(subuser.allowedPages).filter((p) => p !== '/stores' && p !== '/tools')
        : ['/dashboard'];
      const validPages = rawPages.filter((url) => isPageAuthorizedByParent(url));
      const withScanner = Array.from(new Set([...validPages, '/qr-scanner']));
      setAllowedPages(withScanner);

      setHasInspectionAccess(Boolean(subuser.hasInspectionAccess && parentHasInspection));

      const rawProjIds = (subuser.projects || []).map((p: any) =>
        typeof p === 'object' ? p._id : p
      );
      const parentProjIds = parentAllowedProjects.map((p) => p._id);
      const clampedLoadProjs =
        currentUser?.role === 'Admin' ? rawProjIds : rawProjIds.filter((id) => parentProjIds.includes(id));
      setSelectedProjects(clampedLoadProjs);
      if (clampedLoadProjs.length > 0 && parentAllowedPages.some((p) => p.url === '/projects') && !withScanner.includes('/projects')) {
        setAllowedPages([...withScanner, '/projects']);
      }

      const rawStoreIds = (subuser.stores || []).map((s: any) =>
        typeof s === 'object' ? s._id : s
      );
      const parentStoreIds = parentAllowedStores.map((s) => s._id);
      setSelectedStores(
        currentUser?.role === 'Admin' ? rawStoreIds : rawStoreIds.filter((id) => parentStoreIds.includes(id))
      );
    } else {
      setName('');
      setEmail('');
      setUserId('');
      setPhone('');
      setAllowedPages(Array.from(new Set([...parentAllowedPages.slice(0, 3).map((p) => p.url), '/qr-scanner'])));
      setHasInspectionAccess(false);
      setSelectedProjects([]);
      setSelectedStores([]);
      setDocuments([]);
    }
  }, [subuser, visible, parentAllowedPages, parentHasInspection, parentAllowedProjects, parentAllowedStores, currentUser, isPageAuthorizedByParent]);

  const handleUploadOrQueueDocument = async () => {
    if (!selectedFile) {
      Alert.alert('No File Selected', 'Please select a document file first.');
      return;
    }

    if (!isEdit || !subuser?._id) {
      const queued: QueuedDocument = {
        localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file: selectedFile,
        title: docTitle.trim() || selectedFile.name || docCategory,
        documentType: docCategory,
      };
      setQueuedDocuments((prev) => [...prev, queued]);
      setSelectedFile(null);
      setDocTitle('');
      return;
    }

    setUploadingDoc(true);
    try {
      const formData = buildDocumentFormData(selectedFile, docTitle, docCategory);
      const res = await userService.uploadDocument(subuser._id, formData);
      if (res?.success && res?.data) {
        setDocuments(Array.isArray(res.data.documents) ? res.data.documents : []);
        setSelectedFile(null);
        setDocTitle('');
        Alert.alert('Success', 'Document uploaded successfully.');
      } else {
        Alert.alert('Upload Failed', res?.message || 'Could not upload document.');
      }
    } catch (err: any) {
      Alert.alert(
        'Upload Failed',
        err?.response?.data?.message || err?.message || 'Error uploading document.'
      );
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteUploadedDoc = (docId?: string) => {
    if (!docId || !subuser?._id) return;
    Alert.alert('Delete Document', 'Remove this uploaded document from the subuser account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await userService.deleteDocument(subuser._id, docId);
            if (res?.success && res?.data) {
              setDocuments(Array.isArray(res.data.documents) ? res.data.documents : []);
            } else {
              Alert.alert('Delete Failed', res?.message || 'Could not remove document.');
            }
          } catch (err: any) {
            Alert.alert(
              'Delete Failed',
              err?.response?.data?.message || err?.message || 'Error deleting document.'
            );
          }
        },
      },
    ]);
  };

  const togglePage = (url: string) => {
    if (isScannerPage(url)) {
      Alert.alert('Always Granted', 'QR Scanner is permanently granted to all subusers and cannot be disabled.');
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
    const nonScannerPages = parentAllowedPages.filter((p) => !isScannerPage(p.url));
    const allSelected = nonScannerPages.every((p) => hasPageAccess(allowedPages, p.url));
    if (allSelected) {
      setAllowedPages(['/qr-scanner']);
      setSelectedProjects([]);
      setSelectedStores([]);
    } else {
      setAllowedPages(Array.from(new Set([...parentAllowedPages.map((p) => p.url), '/qr-scanner'])));
    }
  };

  const toggleProject = (projId: string) => {
    setSelectedProjects((prev) => {
      const exists = prev.includes(projId);
      const next = exists ? prev.filter((p) => p !== projId) : [...prev, projId];
      if (!exists && next.length > 0 && parentAllowedPages.some((p) => p.url === '/projects')) {
        setAllowedPages((pages) => (pages.includes('/projects') ? pages : [...pages, '/projects']));
      }
      return next;
    });
  };

  const toggleStore = (storeId: string) => {
    setSelectedStores((prev) =>
      prev.includes(storeId) ? prev.filter((s) => s !== storeId) : [...prev, storeId]
    );
  };

  const handleSubmit = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!name.trim()) {
      setActiveTab('details');
      Alert.alert('Required Field', 'Please enter subuser name.');
      return;
    }

    const emailCheck = validateEmail(cleanEmail);
    if (!emailCheck.isValid) {
      setActiveTab('details');
      Alert.alert('Invalid Email', emailCheck.error || "Email address must contain '@' and '.'.");
      return;
    }

    if (!isEdit && !userId.trim()) {
      setActiveTab('details');
      Alert.alert('Required Field', 'Subuser ID / code is required.');
      return;
    }

    // Clamp permissions strictly to parent's authorized boundaries (matches web)
    const filteredPages = normalizeAllowedPages(allowedPages).filter(
      (url) => url !== '/users' && url !== '/stores' && url !== '/tools' && isPageAuthorizedByParent(url)
    );
    const hasProj = filteredPages.includes('/projects');
    const clampedPages = Array.from(new Set([
      ...filteredPages,
      ...(hasProj ? ['/stores', '/tools'] : []),
      '/qr-scanner',
      '/scanner'
    ]));
    const parentProjIds = parentAllowedProjects.map((p) => p._id);
    const clampedProjects = currentUser?.role === 'Admin'
      ? selectedProjects
      : selectedProjects.filter((id) => parentProjIds.includes(id));

    const parentStoreIds = parentAllowedStores.map((s) => s._id);
    const clampedStores = currentUser?.role === 'Admin'
      ? selectedStores
      : selectedStores.filter((id) => parentStoreIds.includes(id));

    setSubmitting(true);
    try {
      const payload: any = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        user_id: userId.trim().toUpperCase(),
        phonenumber: phone.trim() || 'N/A',
        allowedPages: clampedPages,
        hasInspectionAccess: parentHasInspection ? hasInspectionAccess : false,
        projects: clampedProjects,
        stores: clampedStores,
      };

      if (isEdit && subuser) {
        await userService.updateSubuser(subuser._id, payload);
        if (selectedFile) {
          const extraForm = buildDocumentFormData(selectedFile, docTitle, docCategory);
          await userService.uploadDocument(subuser._id, extraForm).catch(() => {});
          setSelectedFile(null);
          setDocTitle('');
        }
        Alert.alert('Success', 'Subuser account updated.');
      } else {
        const createRes = await userService.createSubuser(payload);
        const createdId = createRes?.data?._id;
        const pendingUploads: QueuedDocument[] = [...queuedDocuments];
        if (selectedFile) {
          pendingUploads.push({
            localId: 'pending_current',
            file: selectedFile,
            title: docTitle.trim() || selectedFile.name || docCategory,
            documentType: docCategory,
          });
        }

        let failedDocs = 0;
        if (createdId && pendingUploads.length > 0) {
          for (const item of pendingUploads) {
            try {
              const docFormData = buildDocumentFormData(item.file, item.title, item.documentType);
              await userService.uploadDocument(createdId, docFormData);
            } catch {
              failedDocs += 1;
            }
          }
        }

        if (failedDocs > 0) {
          Alert.alert(
            'Subuser Created',
            `Subuser team account created, but ${failedDocs} document(s) failed to upload. You can re-upload them from Edit Subuser.`
          );
        } else {
          Alert.alert('Success', 'Subuser team account created.');
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      Alert.alert(
        'Submission Failed',
        err?.response?.data?.message || err?.message || 'Could not save subuser account.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    if (!subuser) return;

    Alert.alert(
      'Confirm Delete',
      `Are you sure you want to delete subuser ${subuser.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await userService.deleteSubuser(subuser._id);
              Alert.alert('Success', 'Subuser removed.');
              onSuccess();
              onClose();
            } catch (err: any) {
              Alert.alert('Delete Failed', err?.response?.data?.message || err?.message || 'Could not delete subuser.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} onClose={onClose}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Header (Matches Web format) */}
        <View style={styles.header}>
          <View style={[styles.iconBox, { backgroundColor: '#EEF2FF' }]}>
            <UserPlus size={22} color="#4F46E5" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>
              {isEdit ? 'Edit Subuser' : 'Create New Subuser'}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Subusers operate strictly within your account scope. All logins require parent approval.
            </Text>
          </View>
        </View>

        {/* Subuser Details / Documents Tab Bar (Matches Web) */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: isDark ? '#262626' : '#E2E8F0',
            borderRadius: 12,
            padding: 4,
            marginBottom: 14,
            gap: 4,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setActiveTab('details')}
            style={{
              flex: 1,
              paddingVertical: 8.5,
              borderRadius: 9,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: activeTab === 'details' ? '#4F46E5' : 'transparent',
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: activeTab === 'details' ? '700' : '600',
                color: activeTab === 'details' ? '#FFFFFF' : theme.textSecondary,
              }}
            >
              Subuser Details
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setActiveTab('documents')}
            style={{
              flex: 1,
              flexDirection: 'row',
              paddingVertical: 8.5,
              borderRadius: 9,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              backgroundColor: activeTab === 'documents' ? '#4F46E5' : 'transparent',
            }}
          >
            <FileText
              size={13.5}
              color={activeTab === 'documents' ? '#FFFFFF' : theme.textSecondary}
            />
            <Text
              style={{
                fontSize: 12,
                fontWeight: activeTab === 'documents' ? '700' : '600',
                color: activeTab === 'documents' ? '#FFFFFF' : theme.textSecondary,
              }}
            >
              Documents ({documents.length + queuedDocuments.length + (selectedFile ? 1 : 0)})
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'details' ? (
        <>
        {/* Section 1: Subuser Credentials & Profile */}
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
              Subuser Credentials & Profile
            </Text>
          </View>

          <View style={{ gap: 10 }}>
            <Input
              label="Full Name *"
              placeholder="e.g. Suresh Patel"
              value={name}
              onChangeText={setName}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Input
                  label="Subuser ID / Code *"
                  placeholder="e.g. SUB-1042"
                  value={userId}
                  onChangeText={setUserId}
                  autoCapitalize="characters"
                  editable={!isEdit}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label="Phone Number *"
                  placeholder="e.g. +91 98765 43210"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
              </View>
            </View>

            <Input
              label="Email Address (Login Username) *"
              placeholder="e.g. suresh.sub@larsentoubro.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />


          </View>
        </View>

        {/* Section 2: Allowed Pages Hierarchy (Matches Web format) */}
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
                  Allowed Pages ({parentAllowedPages.filter((p) => isScannerPage(p.url) || hasPageAccess(allowedPages, p.url)).length} of {parentAllowedPages.length} Granted)
                </Text>
              </View>
              <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                Only pages authorized for your account are displayed. Select which pages this subuser can access.
              </Text>
            </View>

            {parentAllowedPages.length > 0 && (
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
                  {parentAllowedPages.filter((p) => !isScannerPage(p.url)).every((p) => hasPageAccess(allowedPages, p.url)) ? 'Revoke All' : 'Grant All'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {parentAllowedPages.length === 0 ? (
            <View style={[styles.emptyBox, { backgroundColor: isDark ? '#262626' : '#F8FAFC' }]}>
              <Text style={{ fontSize: 12, color: theme.textSecondary, textAlign: 'center' }}>
                No authorized pages found on parent account.
              </Text>
            </View>
          ) : (
            <View style={styles.pagesGrid}>
              {parentAllowedPages.map((page) => {
                const isScanner = isScannerPage(page.url);
                const isChecked = isScanner || allowedPages.includes(page.url);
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
                        {isScanner ? 'Permanently granted to all subusers' : page.desc}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Section 3: Operational Permissions - Quality Inspection Access (Matches Web format) */}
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
              Inspection Operational Access
            </Text>
          </View>

          <View
            style={[
              styles.inspectionBox,
              {
                backgroundColor: hasInspectionAccess && parentHasInspection
                  ? isDark
                    ? 'rgba(16, 185, 129, 0.12)'
                    : '#ECFDF5'
                  : isDark
                  ? '#262626'
                  : '#F8FAFC',
                borderColor: hasInspectionAccess && parentHasInspection
                  ? '#10B981'
                  : theme.border,
                opacity: parentHasInspection ? 1 : 0.6,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1, marginRight: 10 }}>
              <View
                style={[
                  styles.smallIconBox,
                  {
                    backgroundColor: hasInspectionAccess && parentHasInspection ? '#D1FAE5' : isDark ? '#2E2E33' : '#E2E8F0',
                  },
                ]}
              >
                <ClipboardCheck size={16} color={hasInspectionAccess && parentHasInspection ? '#059669' : '#64748B'} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                    Grant Tool Inspection Access
                  </Text>
                  {hasInspectionAccess && parentHasInspection && (
                    <View style={styles.enabledBadge}>
                      <Text style={styles.enabledBadgeText}>Enabled</Text>
                    </View>
                  )}
                </View>
                <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 2 }}>
                  Allows subuser to execute tool inspections (Pass/Fail) and route items to Repair or Scrap.
                </Text>
                {!parentHasInspection && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                    <AlertCircle size={12} color="#EF4444" />
                    <Text style={{ fontSize: 10.5, color: '#EF4444', fontWeight: '600' }}>
                      You do not have Inspection access, so you cannot grant it to subusers.
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <Switch
              value={hasInspectionAccess && parentHasInspection}
              disabled={!parentHasInspection}
              onValueChange={setHasInspectionAccess}
              trackColor={{ false: '#94A3B8', true: '#10B981' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Section 4: Inventory Scope - Projects & Stores */}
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
              Assigned Projects ({selectedProjects.length} of {parentAllowedProjects.length} Selected)
            </Text>
            <View style={styles.pillsWrap}>
              {parentAllowedProjects.map((p) => {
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
              {parentAllowedProjects.length === 0 && (
                <Text style={{ fontSize: 11, fontStyle: 'italic', color: theme.textSecondary }}>
                  No projects available under your account.
                </Text>
              )}
            </View>
          </View>

          {/* Assigned Stores Scope (Only shown when at least one project is selected) */}
          {selectedProjects.length > 0 && (
          <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: isDark ? '#2E2E33' : '#F1F5F9' }}>
            <Text style={[styles.subScopeTitle, { color: theme.text }]}>
              Assigned Stores ({selectedStores.length} of {availableSubuserStores.length} Selected)
            </Text>
            <View style={styles.pillsWrap}>
              {availableSubuserStores.length === 0 ? (
                <Text style={{ fontSize: 11, fontStyle: 'italic', color: theme.textSecondary }}>
                  No stores available under the selected project(s).
                </Text>
              ) : (
                availableSubuserStores.map((s) => {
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

        {/* Quick Jump to Documents Section */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setActiveTab('documents')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
            borderWidth: 1,
            borderColor:
              documents.length + queuedDocuments.length + (selectedFile ? 1 : 0) > 0
                ? '#4F46E5'
                : isDark
                ? '#2E2E33'
                : '#E2E8F0',
            borderRadius: 14,
            padding: 13,
            marginBottom: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: isDark ? 'rgba(79, 70, 229, 0.2)' : '#EEF2FF',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <UploadCloud size={17} color="#4F46E5" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                Upload Compliance Documents ({documents.length + queuedDocuments.length + (selectedFile ? 1 : 0)})
              </Text>
              <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 2 }}>
                Attach Aadhaar, PAN, Voter ID, Driving License or Trade License
              </Text>
            </View>
          </View>
          <ChevronRight size={17} color={theme.textSecondary} />
        </TouchableOpacity>

        {/* Section 5: Subuser Login Approval Notice (Matches Web format) */}
        <View
          style={[
            styles.noticeBox,
            {
              backgroundColor: isDark ? 'rgba(59, 130, 246, 0.12)' : '#EFF6FF',
              borderColor: isDark ? 'rgba(59, 130, 246, 0.25)' : '#BFDBFE',
            },
          ]}
        >
          <ShieldCheck size={16} color="#2563EB" style={{ marginTop: 1 }} />
          <Text style={[styles.noticeText, { color: isDark ? '#93C5FD' : '#1D4ED8' }]}>
            Subuser login requests will be sent directly to your account for review and approval.
          </Text>
        </View>
        </>
        ) : (
          <DocumentAttachmentSection
            categories={SUBUSER_DOCUMENT_CATEGORIES}
            docCategory={docCategory}
            onChangeCategory={setDocCategory}
            docTitle={docTitle}
            onChangeTitle={setDocTitle}
            selectedFile={selectedFile}
            onChangeSelectedFile={setSelectedFile}
            isEdit={isEdit}
            uploading={uploadingDoc}
            onUploadOrQueue={handleUploadOrQueueDocument}
            documents={documents}
            queuedDocuments={queuedDocuments}
            onRemoveQueued={(localId) =>
              setQueuedDocuments((prev) => prev.filter((d) => d.localId !== localId))
            }
            onDeleteUploaded={handleDeleteUploadedDoc}
            getDownloadUrl={(doc) =>
              doc.fileName
                ? userService.getDocumentDownloadUrl(doc.fileName)
                : doc.fileUrl
            }
            uploadTitle="Upload New Document (Aadhaar, PAN, Voter ID, License)"
            titlePlaceholder="e.g. Aadhaar Card copy or Verification Document"
            emptySubtitle="Upload Aadhaar, PAN, GST certificate, agreements, or trade licenses above."
            pendingFooterNote="Attached documents will upload automatically when you tap Create Subuser."
          />
        )}

        {/* Action Buttons */}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          {isEdit && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleDelete}
              disabled={deleting || submitting}
              style={[styles.deleteBtn, { backgroundColor: '#FEE2E2' }]}
            >
              <Trash2 size={16} color="#DC2626" />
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
            title={submitting ? 'Saving...' : isEdit ? 'Update Subuser' : 'Create Subuser'}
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
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 4,
  },
  noticeText: {
    fontSize: 11,
    fontWeight: '500',
    flex: 1,
    lineHeight: 15,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
