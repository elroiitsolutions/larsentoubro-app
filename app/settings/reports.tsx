import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import {
  Wrench,
  Truck,
  AlertTriangle,
  ClipboardCheck,
  Recycle,
  Users,
  ShieldCheck,
  Share2,
  SlidersHorizontal,
  X,
  RotateCcw,
  CheckCircle2,
  Clock,
  Archive,
  FileText,
  Package,
  MapPin,
  Calendar,
  FolderGit2,
  Store,
  Building,
  Phone,
  Mail,
  QrCode,
  Tag,
  ShieldAlert,
  User,
  Check,
} from 'lucide-react-native';
import { ScreenWrapper } from '@/components/layout/ScreenWrapper';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuthStore } from '@/features/auth/store/authStore';
import { SearchBar } from '@/components/common/SearchBar';
import { Card } from '@/components/ui/Card';
import { Loader } from '@/components/ui/Loader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { reportService } from '@/features/reports/services/reportService';
import { projectService } from '@/features/projects/services/projectService';
import { storeService } from '@/features/stores/services/storeService';
import { profileService } from '@/features/profiles/services/profileService';
import { ProjectRecord } from '@/features/projects/types';
import { StoreRecord } from '@/features/stores/types';
import { ProfileRecord } from '@/features/profiles/types';
import { ReportFilterState, DEFAULT_REPORT_FILTERS } from '@/features/reports/types';
import { ReportFilterModal } from '@/features/reports/components/ReportFilterModal';
import {
  ColumnDefinition,
  ReportStatItem,
} from '@/features/reports/utils/reportPdfGenerator';
import { shareReportExcel } from '@/features/reports/utils/reportExcelExporter';

type ReportTabKey =
  | 'tools'
  | 'challans'
  | 'missing'
  | 'inspections'
  | 'scrap'
  | 'subcontractors'
  | 'logins';

interface TabDefinition {
  key: ReportTabKey;
  label: string;
  icon: any;
  color: string;
}

const TABS: TabDefinition[] = [
  { key: 'tools', label: 'Tools Inventory', icon: Wrench, color: '#2563EB' },
  { key: 'challans', label: 'Challans & Gate Pass', icon: Truck, color: '#059669' },
  { key: 'missing', label: 'Loss & Missing Audit', icon: AlertTriangle, color: '#DC2626' },
  { key: 'inspections', label: 'Inspection Compliance', icon: ClipboardCheck, color: '#D97706' },
  { key: 'scrap', label: 'Scrap & Disposal', icon: Recycle, color: '#7C3AED' },
  { key: 'subcontractors', label: 'Subcontractor Custody', icon: Users, color: '#0284C7' },
  { key: 'logins', label: 'Security & Logins', icon: ShieldCheck, color: '#0D9488' },
];

const getToolStatusStyle = (status?: string, isDark?: boolean) => {
  switch (status) {
    case 'Available':
      return {
        text: isDark ? '#34D399' : '#15803D',
        bg: isDark ? 'rgba(16, 185, 129, 0.18)' : '#DCFCE7',
        border: isDark ? 'rgba(16, 185, 129, 0.35)' : '#BBF7D0',
      };
    case 'Issued':
      return {
        text: isDark ? '#818CF8' : '#4338CA',
        bg: isDark ? 'rgba(99, 102, 241, 0.18)' : '#EEF2FF',
        border: isDark ? 'rgba(99, 102, 241, 0.35)' : '#C7D2FE',
      };
    case 'Moving':
      return {
        text: isDark ? '#FBBF24' : '#B45309',
        bg: isDark ? 'rgba(245, 158, 11, 0.18)' : '#FEF3C7',
        border: isDark ? 'rgba(245, 158, 11, 0.35)' : '#FDE68A',
      };
    case 'Repair':
      return {
        text: isDark ? '#FB923C' : '#C2410C',
        bg: isDark ? 'rgba(249, 115, 22, 0.18)' : '#FFEDD5',
        border: isDark ? 'rgba(249, 115, 22, 0.35)' : '#FED7AA',
      };
    case 'Missing':
      return {
        text: isDark ? '#F87171' : '#BE123C',
        bg: isDark ? 'rgba(239, 68, 68, 0.18)' : '#FEE2E2',
        border: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
      };
    case 'Scrapped':
      return {
        text: isDark ? '#94A3B8' : '#475569',
        bg: isDark ? 'rgba(148, 163, 184, 0.18)' : '#F1F5F9',
        border: isDark ? 'rgba(148, 163, 184, 0.35)' : '#E2E8F0',
      };
    default:
      return {
        text: isDark ? '#60A5FA' : '#1D4ED8',
        bg: isDark ? 'rgba(59, 130, 246, 0.18)' : '#EFF6FF',
        border: isDark ? 'rgba(59, 130, 246, 0.35)' : '#BFDBFE',
      };
  }
};

interface ActiveTabConfig {
  title: string;
  subtitle: string;
  stats: ReportStatItem[];
  columns: ColumnDefinition[];
}

export default function ReportsHubScreen() {
  const { theme, isDark } = useAppTheme();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<ReportTabKey>('tools');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reportData, setReportData] = useState<any[]>([]);
  const [summaryStats, setSummaryStats] = useState<any>({});

  // Filter State & Modal
  const [filters, setFilters] = useState<ReportFilterState>(DEFAULT_REPORT_FILTERS);
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  // Master Data for Filters
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [vendors, setVendors] = useState<ProfileRecord[]>([]);
  const [scrapDealers, setScrapDealers] = useState<ProfileRecord[]>([]);

  const visibleTabs = useMemo(() => {
    if (user?.role !== 'Admin') {
      return TABS.filter((t) => t.key !== 'logins');
    }
    return TABS;
  }, [user?.role]);

  useEffect(() => {
    const loadMasters = async () => {
      try {
        const [projs, storesList, subcontractors, dealers] = await Promise.all([
          projectService.getProjects().catch(() => []),
          storeService.getStores().catch(() => []),
          profileService.getProfiles('Subcontractor').catch(() => []),
          profileService.getProfiles('ScrapDealer').catch(() => []),
        ]);
        setProjects(projs || []);
        setStores(storesList || []);
        setVendors(subcontractors || []);
        setScrapDealers(dealers || []);
      } catch (err) {
        console.warn('Failed to load master report filters', err);
      }
    };
    loadMasters();
  }, []);

  const fetchTabReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = {
        limit: 100,
      };
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }
      if (filters.project && filters.project !== 'All') {
        params.project = filters.project;
      }
      if (filters.store && filters.store !== 'All') {
        params.store = filters.store;
      }
      if (filters.vendor && filters.vendor !== 'All') {
        params.vendor = filters.vendor;
      }
      if (filters.startDate) {
        params.startDate = filters.startDate;
      }
      if (filters.endDate) {
        params.endDate = filters.endDate;
      }

      switch (activeTab) {
        case 'tools': {
          if (filters.toolStatus && filters.toolStatus !== 'All') {
            params.status = filters.toolStatus;
          }
          if (filters.toolType && filters.toolType !== 'All') {
            params.toolType = filters.toolType;
          }
          if (filters.toolPrinted && filters.toolPrinted !== 'All') {
            params.isPrinted = filters.toolPrinted === 'Yes';
          }
          const res = await reportService.getToolsReport(params);
          setReportData(res.data || []);
          setSummaryStats(res.summary || {});
          break;
        }
        case 'challans': {
          if (filters.challanType && filters.challanType !== 'All') {
            params.challanType = filters.challanType;
          }
          if (filters.challanStatus && filters.challanStatus !== 'All') {
            params.status = filters.challanStatus;
          }
          if (filters.outstandingOnly) {
            params.isOutstandingOnly = 'true';
          }
          const res = await reportService.getChallansReport(params);
          setReportData(res.data || []);
          setSummaryStats(res.summary || {});
          break;
        }
        case 'missing': {
          if (filters.missingStatus && filters.missingStatus !== 'All') {
            params.status = filters.missingStatus;
          }
          const res = await reportService.getMissingToolsReport(params);
          setReportData(res.data || []);
          setSummaryStats(res.summary || {});
          break;
        }
        case 'inspections': {
          if (filters.inspectionCompliance && filters.inspectionCompliance !== 'All') {
            params.complianceStatus = filters.inspectionCompliance;
          }
          if (filters.inspectionResult && filters.inspectionResult !== 'All') {
            params.inspectionResult = filters.inspectionResult;
          }
          if (filters.lifeExtension && filters.lifeExtension !== 'All') {
            params.lifeExtension = filters.lifeExtension;
          }
          const res = await reportService.getInspectionsReport(params);
          setReportData(res.data || []);
          setSummaryStats(res.summary || {});
          break;
        }
        case 'scrap': {
          if (filters.scrapDisposalStatus && filters.scrapDisposalStatus !== 'All') {
            params.disposalStatus = filters.scrapDisposalStatus;
          }
          if (filters.scrapDealer && filters.scrapDealer !== 'All') {
            params.scrapDealer = filters.scrapDealer;
          }
          const res = await reportService.getScrapReport(params);
          setReportData(res.data || []);
          setSummaryStats(res.summary || {});
          break;
        }
        case 'subcontractors': {
          if (filters.complianceTier && filters.complianceTier !== 'All') {
            params.complianceFilter = filters.complianceTier;
          }
          const res = await reportService.getSubcontractorsReport(params);
          setReportData(res.data || []);
          setSummaryStats(res.summary || {});
          break;
        }
        case 'logins': {
          if (filters.loginRole && filters.loginRole !== 'All') {
            params.role = filters.loginRole;
          }
          if (filters.loginStatus && filters.loginStatus !== 'All') {
            params.status = filters.loginStatus;
          }
          const res = await reportService.getLoginReport(params);
          setReportData(res.data || []);
          setSummaryStats(res.stats || {});
          break;
        }
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to fetch report register.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, searchQuery, filters]);

  useEffect(() => {
    fetchTabReport();
  }, [fetchTabReport]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTabReport();
  };

  const handleTabChange = (tabKey: ReportTabKey) => {
    setActiveTab(tabKey);
    setSearchQuery('');
  };

  const handleQuickDatePreset = (presetKey: 'all' | 'today' | 'month' | '30days') => {
    const today = new Date();
    const toStr = today.toISOString().split('T')[0];

    if (presetKey === 'all') {
      setFilters((prev) => ({
        ...prev,
        datePreset: 'all',
        startDate: '',
        endDate: '',
      }));
    } else if (presetKey === 'today') {
      setFilters((prev) => ({
        ...prev,
        datePreset: 'today',
        startDate: toStr,
        endDate: toStr,
      }));
    } else if (presetKey === 'month') {
      const fromDate = new Date(today.getFullYear(), today.getMonth(), 1);
      setFilters((prev) => ({
        ...prev,
        datePreset: 'month',
        startDate: fromDate.toISOString().split('T')[0],
        endDate: toStr,
      }));
    } else if (presetKey === '30days') {
      const fromDate = new Date();
      fromDate.setDate(today.getDate() - 30);
      setFilters((prev) => ({
        ...prev,
        datePreset: '30days',
        startDate: fromDate.toISOString().split('T')[0],
        endDate: toStr,
      }));
    }
  };

  // Define tab configuration, Bento KPIs, and PDF table columns
  const activeTabConfig: ActiveTabConfig = useMemo(() => {
    switch (activeTab) {
      case 'tools':
        return {
          title: 'Equipment & Tools Inventory Register',
          subtitle: 'Active Equipment Inventory across all L&T Facilities',
          stats: [
            {
              label: 'TOTAL TOOLS',
              value: summaryStats.totalTools ?? summaryStats.total ?? reportData.length,
              desc: 'Tracked assets',
              icon: Wrench,
              color: '#2563EB',
              bgColor: isDark ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.1)',
            },
            {
              label: 'AVAILABLE',
              value: summaryStats.availableCount ?? 0,
              desc: 'Ready in stores',
              icon: CheckCircle2,
              color: '#059669',
              bgColor: isDark ? 'rgba(5, 150, 105, 0.2)' : 'rgba(5, 150, 105, 0.1)',
            },
            {
              label: 'ISSUED / DC',
              value: summaryStats.issuedCount ?? 0,
              desc: 'Out at workfronts',
              icon: Truck,
              color: '#4F46E5',
              bgColor: isDark ? 'rgba(79, 70, 229, 0.2)' : 'rgba(79, 70, 229, 0.1)',
            },
            {
              label: 'UNDER REPAIR',
              value: summaryStats.repairCount ?? summaryStats.underRepairCount ?? 0,
              desc: 'In maintenance',
              icon: Wrench,
              color: '#EA580C',
              bgColor: isDark ? 'rgba(234, 88, 12, 0.2)' : 'rgba(234, 88, 12, 0.1)',
            },
            {
              label: 'INSPECTION DUE',
              value: summaryStats.overdueCount ?? summaryStats.inspectionDueCount ?? 0,
              desc: 'Requires engineer audit',
              icon: Clock,
              color: '#D97706',
              bgColor: isDark ? 'rgba(217, 119, 6, 0.2)' : 'rgba(217, 119, 6, 0.1)',
            },
            {
              label: 'MISSING',
              value: summaryStats.missingCount ?? 0,
              desc: 'Unreconciled loss',
              icon: AlertTriangle,
              color: '#E11D48',
              bgColor: isDark ? 'rgba(225, 29, 72, 0.2)' : 'rgba(225, 29, 72, 0.1)',
            },
            {
              label: 'SCRAPPED',
              value: summaryStats.scrappedCount ?? 0,
              desc: 'Decommissioned',
              icon: Archive,
              color: '#6B7280',
              bgColor: isDark ? 'rgba(107, 114, 128, 0.2)' : 'rgba(107, 114, 128, 0.1)',
            },
          ],
          columns: [
            { title: 'Tool ID', key: 'toolId' },
            { title: 'Description', key: 'description' },
            { title: 'Category', key: 'category' },
            {
              title: 'Store / Site',
              key: 'currentSite',
              render: (r: any) => r.currentSite?.name || r.store?.name || '-',
            },
            { title: 'Status', key: 'status' },
            {
              title: 'Validation',
              key: 'validation',
              render: (r: any) => r.validation || r.validityPeriod || '-',
            },
          ] as ColumnDefinition[],
        };
      case 'challans':
        return {
          title: 'Movement & Gate Pass Delivery Challans',
          subtitle: 'Dispatch & Return Audit Records',
          stats: [
            {
              label: 'TOTAL CHALLANS',
              value: summaryStats.totalChallans ?? summaryStats.total ?? reportData.length,
              desc: 'All movements',
              icon: FileText,
              color: '#2563EB',
              bgColor: isDark ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.1)',
            },
            {
              label: 'DELIVERY (DC)',
              value: summaryStats.deliveryCount ?? 0,
              desc: `${summaryStats.activeCount ?? 0} active`,
              icon: Truck,
              color: '#2563EB',
              bgColor: isDark ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.1)',
            },
            {
              label: 'RETURN (RC)',
              value: summaryStats.returnCount ?? 0,
              desc: 'Processed returns',
              icon: RotateCcw,
              color: '#059669',
              bgColor: isDark ? 'rgba(5, 150, 105, 0.2)' : 'rgba(5, 150, 105, 0.1)',
            },
            {
              label: 'DISPATCHED TOOLS',
              value: summaryStats.totalToolsDispatched ?? 0,
              desc: 'Sent on DCs',
              icon: Package,
              color: '#4F46E5',
              bgColor: isDark ? 'rgba(79, 70, 229, 0.2)' : 'rgba(79, 70, 229, 0.1)',
            },
            {
              label: 'RETURNED TOOLS',
              value: summaryStats.totalToolsReturned ?? 0,
              desc: 'Safely received',
              icon: CheckCircle2,
              color: '#0D9488',
              bgColor: isDark ? 'rgba(13, 148, 136, 0.2)' : 'rgba(13, 148, 136, 0.1)',
            },
            {
              label: 'OUTSTANDING',
              value: summaryStats.totalOutstandingTools ?? 0,
              desc: 'Pending return in field',
              icon: Clock,
              color: '#D97706',
              bgColor: isDark ? 'rgba(217, 119, 6, 0.2)' : 'rgba(217, 119, 6, 0.1)',
            },
          ],
          columns: [
            { title: 'Challan No', key: 'challanNumber' },
            { title: 'Type', key: 'challanType' },
            {
              title: 'Date',
              key: 'challanDate',
              render: (r: any) =>
                r.challanDate ? new Date(r.challanDate).toLocaleDateString('en-GB') : '-',
            },
            {
              title: 'Receiver / Subcontractor',
              key: 'subcontractorName',
              render: (r: any) => r.subcontractorName || r.vendor?.name || r.receiverName || '-',
            },
            { title: 'Tools', key: 'toolCount' },
            { title: 'Status', key: 'status' },
          ] as ColumnDefinition[],
        };
      case 'missing':
        return {
          title: 'Loss & Missing Tools Register',
          subtitle: 'Discrepancy and Return Loss Tracking',
          stats: [
            {
              label: 'TOTAL MISSING TOOLS',
              value: summaryStats.totalMissing ?? summaryStats.total ?? reportData.length,
              desc: 'Tools flagged lost at workfronts',
              icon: AlertTriangle,
              color: '#E11D48',
              bgColor: isDark ? 'rgba(225, 29, 72, 0.2)' : 'rgba(225, 29, 72, 0.1)',
            },
            {
              label: 'RESPONSIBLE VENDORS',
              value: summaryStats.uniqueVendorsCount ?? 0,
              desc: 'Subcontractors with missing items',
              icon: Users,
              color: '#4F46E5',
              bgColor: isDark ? 'rgba(79, 70, 229, 0.2)' : 'rgba(79, 70, 229, 0.1)',
            },
            {
              label: 'IMPACTED PROJECTS',
              value: summaryStats.uniqueProjectsCount ?? 0,
              desc: 'Sites where losses occurred',
              icon: MapPin,
              color: '#059669',
              bgColor: isDark ? 'rgba(5, 150, 105, 0.2)' : 'rgba(5, 150, 105, 0.1)',
            },
          ],
          columns: [
            { title: 'Tool ID', key: 'toolIdStr' },
            { title: 'Description', key: 'description' },
            {
              title: 'Missing Date',
              key: 'missingDate',
              render: (r: any) =>
                r.missingDate ? new Date(r.missingDate).toLocaleDateString('en-GB') : '-',
            },
            { title: 'DC Number', key: 'dcNumber' },
            { title: 'RC Number', key: 'rcNumber' },
            { title: 'Vendor / Custodian', key: 'vendorName' },
            { title: 'Loss Remarks', key: 'remarks' },
          ] as ColumnDefinition[],
        };
      case 'inspections':
        return {
          title: 'Statutory Inspections & Calibration Compliance',
          subtitle: 'Safety Audit Status & Renewals',
          stats: [
            {
              label: 'ACTIVE FLEET',
              value: summaryStats.totalTools ?? summaryStats.total ?? reportData.length,
              desc: 'Tracked assets',
              icon: Wrench,
              color: '#2563EB',
              bgColor: isDark ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.1)',
            },
            {
              label: 'OVERDUE',
              value: summaryStats.overdueCount ?? 0,
              desc: 'Requires immediate halt',
              icon: AlertTriangle,
              color: '#E11D48',
              bgColor: isDark ? 'rgba(225, 29, 72, 0.2)' : 'rgba(225, 29, 72, 0.1)',
            },
            {
              label: 'DUE SOON (30D)',
              value: summaryStats.dueSoonCount ?? 0,
              desc: 'Schedule inspection',
              icon: Clock,
              color: '#D97706',
              bgColor: isDark ? 'rgba(217, 119, 6, 0.2)' : 'rgba(217, 119, 6, 0.1)',
            },
            {
              label: 'PASSED',
              value: summaryStats.passedCount ?? 0,
              desc: 'Certified fit for use',
              icon: CheckCircle2,
              color: '#059669',
              bgColor: isDark ? 'rgba(5, 150, 105, 0.2)' : 'rgba(5, 150, 105, 0.1)',
            },
            {
              label: 'FAILED / REPAIR',
              value: summaryStats.failedCount ?? 0,
              desc: 'Quarantined / repair',
              icon: X,
              color: '#DC2626',
              bgColor: isDark ? 'rgba(220, 38, 38, 0.2)' : 'rgba(220, 38, 38, 0.1)',
            },
            {
              label: 'LIFE EXTENDED',
              value: summaryStats.lifeExtendedCount ?? 0,
              desc: '+1 or +2 yrs granted',
              icon: ClipboardCheck,
              color: '#7C3AED',
              bgColor: isDark ? 'rgba(124, 58, 237, 0.2)' : 'rgba(124, 58, 237, 0.1)',
            },
          ],
          columns: [
            { title: 'Tool ID', key: 'toolId' },
            { title: 'Description', key: 'description' },
            {
              title: 'Last Inspected',
              key: 'lastInspectionDate',
              render: (r: any) =>
                r.lastInspectionDate
                  ? new Date(r.lastInspectionDate).toLocaleDateString('en-GB')
                  : '-',
            },
            {
              title: 'Expiry Date',
              key: 'nextInspectionDueDate',
              render: (r: any) =>
                r.nextInspectionDueDate
                  ? new Date(r.nextInspectionDueDate).toLocaleDateString('en-GB')
                  : '-',
            },
            { title: 'Status', key: 'complianceBadge' },
          ] as ColumnDefinition[],
        };
      case 'scrap':
        return {
          title: 'Scrap & Asset Disposal Manifests',
          subtitle: 'Retired and Decommissioned Equipment',
          stats: [
            {
              label: 'TOTAL SCRAPPED',
              value: summaryStats.totalScrapped ?? summaryStats.total ?? reportData.length,
              desc: 'End-of-life or unserviceable',
              icon: Archive,
              color: '#6B7280',
              bgColor: isDark ? 'rgba(107, 114, 128, 0.2)' : 'rgba(107, 114, 128, 0.1)',
            },
            {
              label: 'PENDING DISPOSAL',
              value: summaryStats.pendingCount ?? 0,
              desc: 'In yard awaiting SDC',
              icon: Clock,
              color: '#D97706',
              bgColor: isDark ? 'rgba(217, 119, 6, 0.2)' : 'rgba(217, 119, 6, 0.1)',
            },
            {
              label: 'DISPOSED VIA SDC',
              value: summaryStats.disposedCount ?? 0,
              desc: 'Handed to scrap dealers',
              icon: CheckCircle2,
              color: '#059669',
              bgColor: isDark ? 'rgba(5, 150, 105, 0.2)' : 'rgba(5, 150, 105, 0.1)',
            },
          ],
          columns: [
            { title: 'Tool ID', key: 'toolId' },
            { title: 'Description', key: 'description' },
            {
              title: 'Scrapped Date',
              key: 'scrappedAt',
              render: (r: any) =>
                r.scrappedAt ? new Date(r.scrappedAt).toLocaleDateString('en-GB') : '-',
            },
            { title: 'Reason', key: 'scrapReason' },
            {
              title: 'Status',
              key: 'isDisposed',
              render: (r: any) => (r.isDisposed ? 'Disposed via DC' : 'Pending Disposal'),
            },
          ] as ColumnDefinition[],
        };
      case 'subcontractors':
        return {
          title: 'Subcontractor Custody Ledger',
          subtitle: 'Partner Holding & Return Compliance Metrics',
          stats: [
            {
              label: 'ACTIVE SUBCONTRACTORS',
              value: summaryStats.totalSubcontractors ?? summaryStats.total ?? reportData.length,
              desc: 'Engaged with tooling',
              icon: Users,
              color: '#2563EB',
              bgColor: isDark ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.1)',
            },
            {
              label: 'EQUIPMENT IN FIELD',
              value: summaryStats.totalToolsInField ?? 0,
              desc: 'Current contractor holding',
              icon: Package,
              color: '#4F46E5',
              bgColor: isDark ? 'rgba(79, 70, 229, 0.2)' : 'rgba(79, 70, 229, 0.1)',
            },
            {
              label: 'TOTAL MISSING TOOLS',
              value: summaryStats.totalMissingTools ?? 0,
              desc: 'Lost under vendor custody',
              icon: AlertTriangle,
              color: '#E11D48',
              bgColor: isDark ? 'rgba(225, 29, 72, 0.2)' : 'rgba(225, 29, 72, 0.1)',
            },
            {
              label: 'AVG RETURN COMPLIANCE',
              value: `${summaryStats.averageComplianceRate ?? 100}%`,
              desc: 'Fleet turnaround index',
              icon: CheckCircle2,
              color: '#059669',
              bgColor: isDark ? 'rgba(5, 150, 105, 0.2)' : 'rgba(5, 150, 105, 0.1)',
            },
          ],
          columns: [
            { title: 'Name', key: 'name' },
            { title: 'Code', key: 'code' },
            { title: 'Dispatched', key: 'totalDispatched' },
            { title: 'Returned', key: 'totalReturned' },
            { title: 'Missing', key: 'totalMissing' },
            { title: 'Currently Holding', key: 'holdingCount' },
            {
              title: 'Return Rate',
              key: 'returnComplianceRate',
              render: (r: any) => `${r.returnComplianceRate || 0}%`,
            },
          ] as ColumnDefinition[],
        };
      case 'logins':
        return {
          title: 'Security & Login Activity Register',
          subtitle: 'User Session History & Security Events',
          stats: [
            {
              label: 'TOTAL ATTEMPTS',
              value: summaryStats.total ?? reportData.length,
              desc: 'Logged authentications',
              icon: ShieldCheck,
              color: '#2563EB',
              bgColor: isDark ? 'rgba(37, 99, 235, 0.2)' : 'rgba(37, 99, 235, 0.1)',
            },
            {
              label: 'DIRECT SUCCESS',
              value: summaryStats.success ?? 0,
              desc: 'Authorized logins',
              icon: CheckCircle2,
              color: '#059669',
              bgColor: isDark ? 'rgba(5, 150, 105, 0.2)' : 'rgba(5, 150, 105, 0.1)',
            },
            {
              label: 'PENDING APPROVAL',
              value: summaryStats.pending ?? 0,
              desc: 'Subuser approvals',
              icon: Clock,
              color: '#D97706',
              bgColor: isDark ? 'rgba(217, 119, 6, 0.2)' : 'rgba(217, 119, 6, 0.1)',
            },
            {
              label: 'FAILED',
              value: summaryStats.failed ?? 0,
              desc: 'Bad credentials',
              icon: AlertTriangle,
              color: '#E11D48',
              bgColor: isDark ? 'rgba(225, 29, 72, 0.2)' : 'rgba(225, 29, 72, 0.1)',
            },
            {
              label: 'REJECTED',
              value: summaryStats.rejected ?? 0,
              desc: 'Admin rejected',
              icon: X,
              color: '#DC2626',
              bgColor: isDark ? 'rgba(220, 38, 38, 0.2)' : 'rgba(220, 38, 38, 0.1)',
            },
          ],
          columns: [
            { title: 'User Name', key: 'userName' },
            { title: 'Role', key: 'role' },
            { title: 'Status', key: 'status' },
            {
              title: 'Login Time',
              key: 'loginAt',
              render: (r: any) =>
                r.loginAt ? new Date(r.loginAt).toLocaleString('en-GB') : '-',
            },
          ] as ColumnDefinition[],
        };
    }
  }, [activeTab, summaryStats, reportData, isDark]);

  const handleShareExcel = async () => {
    try {
      setExporting(true);
      const exportParams: Record<string, string> = {};
      if (searchQuery.trim()) exportParams.search = searchQuery.trim();
      if (filters.project && filters.project !== 'All') exportParams.project = filters.project;
      if (filters.store && filters.store !== 'All') exportParams.store = filters.store;
      if (filters.vendor && filters.vendor !== 'All') exportParams.vendor = filters.vendor;
      if (filters.startDate) exportParams.startDate = filters.startDate;
      if (filters.endDate) exportParams.endDate = filters.endDate;

      if (activeTab === 'tools') {
        if (filters.toolStatus !== 'All') exportParams.status = filters.toolStatus;
        if (filters.toolType !== 'All') exportParams.toolType = filters.toolType;
        if (filters.toolPrinted !== 'All') exportParams.isPrinted = String(filters.toolPrinted === 'Yes');
      } else if (activeTab === 'challans') {
        if (filters.challanType !== 'All') exportParams.challanType = filters.challanType;
        if (filters.challanStatus !== 'All') exportParams.status = filters.challanStatus;
        if (filters.outstandingOnly) exportParams.isOutstandingOnly = 'true';
      } else if (activeTab === 'missing') {
        if (filters.missingStatus !== 'All') exportParams.status = filters.missingStatus;
      } else if (activeTab === 'inspections') {
        if (filters.inspectionCompliance !== 'All') exportParams.complianceStatus = filters.inspectionCompliance;
        if (filters.inspectionResult && filters.inspectionResult !== 'All') exportParams.inspectionResult = filters.inspectionResult;
        if (filters.lifeExtension !== 'All') exportParams.lifeExtension = filters.lifeExtension;
      } else if (activeTab === 'scrap') {
        if (filters.scrapDisposalStatus !== 'All') exportParams.disposalStatus = filters.scrapDisposalStatus;
        if (filters.scrapDealer !== 'All') exportParams.scrapDealer = filters.scrapDealer;
      } else if (activeTab === 'subcontractors') {
        if (filters.complianceTier !== 'All') exportParams.complianceFilter = filters.complianceTier;
      } else if (activeTab === 'logins') {
        if (filters.loginRole !== 'All') exportParams.role = filters.loginRole;
        if (filters.loginStatus !== 'All') exportParams.status = filters.loginStatus;
      }

      await shareReportExcel({
        reportType: activeTab,
        title: activeTabConfig.title,
        params: exportParams,
        hasData: reportData.length > 0,
      });
    } catch (err: any) {
      Alert.alert('Export Error', err?.message || 'Could not share Excel report.');
    } finally {
      setExporting(false);
    }
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.project !== 'All') count++;
    if (filters.store !== 'All') count++;
    if (filters.vendor !== 'All') count++;
    if (filters.datePreset !== 'all' || filters.startDate || filters.endDate) count++;

    if (activeTab === 'tools') {
      if (filters.toolStatus !== 'All') count++;
      if (filters.toolPrinted !== 'All') count++;
      if (filters.toolType !== 'All') count++;
    } else if (activeTab === 'challans') {
      if (filters.challanType !== 'All') count++;
      if (filters.challanStatus !== 'All') count++;
      if (filters.outstandingOnly) count++;
    } else if (activeTab === 'missing') {
      if (filters.missingStatus !== 'All') count++;
    } else if (activeTab === 'inspections') {
      if (filters.inspectionCompliance !== 'All') count++;
      if (filters.lifeExtension !== 'All') count++;
    } else if (activeTab === 'scrap') {
      if (filters.scrapDisposalStatus !== 'All') count++;
      if (filters.scrapDealer !== 'All') count++;
    } else if (activeTab === 'subcontractors') {
      if (filters.complianceTier !== 'All') count++;
    } else if (activeTab === 'logins') {
      if (filters.loginRole !== 'All') count++;
      if (filters.loginStatus !== 'All') count++;
    }
    return count;
  }, [filters, activeTab]);

  const activeFilterTags = useMemo(() => {
    const tags: { key: string; label: string; onClear: () => void }[] = [];

    if (filters.project !== 'All') {
      const proj = projects.find((p) => p._id === filters.project);
      tags.push({
        key: 'project',
        label: `Project: ${proj?.name || filters.project}`,
        onClear: () => setFilters((prev) => ({ ...prev, project: 'All', store: 'All' })),
      });
    }

    if (filters.store !== 'All') {
      const st = stores.find((s) => s._id === filters.store);
      tags.push({
        key: 'store',
        label: `Store: ${st?.name || filters.store}`,
        onClear: () => setFilters((prev) => ({ ...prev, store: 'All' })),
      });
    }

    if (filters.vendor !== 'All') {
      tags.push({
        key: 'vendor',
        label: `Vendor: ${filters.vendor}`,
        onClear: () => setFilters((prev) => ({ ...prev, vendor: 'All' })),
      });
    }

    if (filters.datePreset !== 'all') {
      const presetLabels: Record<string, string> = {
        today: 'Date: Today',
        month: 'Date: This Month',
        '30days': 'Date: Last 30 Days',
      };
      tags.push({
        key: 'datePreset',
        label: presetLabels[filters.datePreset] || 'Date Filtered',
        onClear: () =>
          setFilters((prev) => ({
            ...prev,
            datePreset: 'all',
            startDate: '',
            endDate: '',
          })),
      });
    } else if (filters.startDate || filters.endDate) {
      tags.push({
        key: 'customDate',
        label: `${filters.startDate || ''} ~ ${filters.endDate || ''}`,
        onClear: () =>
          setFilters((prev) => ({
            ...prev,
            datePreset: 'all',
            startDate: '',
            endDate: '',
          })),
      });
    }

    if (activeTab === 'tools') {
      if (filters.toolStatus !== 'All') {
        tags.push({
          key: 'toolStatus',
          label: `Status: ${filters.toolStatus}`,
          onClear: () => setFilters((prev) => ({ ...prev, toolStatus: 'All' })),
        });
      }
      if (filters.toolPrinted !== 'All') {
        tags.push({
          key: 'toolPrinted',
          label: `QR: ${filters.toolPrinted === 'Yes' ? 'Printed' : 'Not Printed'}`,
          onClear: () => setFilters((prev) => ({ ...prev, toolPrinted: 'All' })),
        });
      }
      if (filters.toolType !== 'All') {
        tags.push({
          key: 'toolType',
          label: `Category: ${filters.toolType}`,
          onClear: () => setFilters((prev) => ({ ...prev, toolType: 'All' })),
        });
      }
    } else if (activeTab === 'challans') {
      if (filters.challanType !== 'All') {
        tags.push({
          key: 'challanType',
          label: `Type: ${filters.challanType}`,
          onClear: () => setFilters((prev) => ({ ...prev, challanType: 'All' })),
        });
      }
      if (filters.challanStatus !== 'All') {
        tags.push({
          key: 'challanStatus',
          label: `Status: ${filters.challanStatus}`,
          onClear: () => setFilters((prev) => ({ ...prev, challanStatus: 'All' })),
        });
      }
      if (filters.outstandingOnly) {
        tags.push({
          key: 'outstandingOnly',
          label: 'Outstanding Only',
          onClear: () => setFilters((prev) => ({ ...prev, outstandingOnly: false })),
        });
      }
    } else if (activeTab === 'missing') {
      if (filters.missingStatus !== 'All') {
        tags.push({
          key: 'missingStatus',
          label: `Status: ${filters.missingStatus}`,
          onClear: () => setFilters((prev) => ({ ...prev, missingStatus: 'All' })),
        });
      }
    } else if (activeTab === 'inspections') {
      if (filters.inspectionCompliance !== 'All') {
        tags.push({
          key: 'inspectionCompliance',
          label: `Compliance: ${filters.inspectionCompliance}`,
          onClear: () => setFilters((prev) => ({ ...prev, inspectionCompliance: 'All' })),
        });
      }
      if (filters.lifeExtension !== 'All') {
        tags.push({
          key: 'lifeExtension',
          label: `Extension: ${filters.lifeExtension}`,
          onClear: () => setFilters((prev) => ({ ...prev, lifeExtension: 'All' })),
        });
      }
    } else if (activeTab === 'scrap') {
      if (filters.scrapDisposalStatus !== 'All') {
        tags.push({
          key: 'scrapDisposalStatus',
          label: `Disposal: ${filters.scrapDisposalStatus}`,
          onClear: () => setFilters((prev) => ({ ...prev, scrapDisposalStatus: 'All' })),
        });
      }
      if (filters.scrapDealer !== 'All') {
        const dealer = scrapDealers.find((d) => d._id === filters.scrapDealer);
        tags.push({
          key: 'scrapDealer',
          label: `Dealer: ${dealer?.name || filters.scrapDealer}`,
          onClear: () => setFilters((prev) => ({ ...prev, scrapDealer: 'All' })),
        });
      }
    } else if (activeTab === 'subcontractors') {
      if (filters.complianceTier !== 'All') {
        tags.push({
          key: 'complianceTier',
          label: `Tier: ${filters.complianceTier}`,
          onClear: () => setFilters((prev) => ({ ...prev, complianceTier: 'All' })),
        });
      }
    } else if (activeTab === 'logins') {
      if (filters.loginRole !== 'All') {
        tags.push({
          key: 'loginRole',
          label: `Role: ${filters.loginRole}`,
          onClear: () => setFilters((prev) => ({ ...prev, loginRole: 'All' })),
        });
      }
      if (filters.loginStatus !== 'All') {
        tags.push({
          key: 'loginStatus',
          label: `Status: ${filters.loginStatus}`,
          onClear: () => setFilters((prev) => ({ ...prev, loginStatus: 'All' })),
        });
      }
    }

    return tags;
  }, [filters, activeTab, projects, stores, scrapDealers]);

  return (
    <ScreenWrapper title="Reports & Audit Hub" showBack requiredPage="/reports">
      {/* Horizontal Scrollable Tabs */}
      <View
        style={{
          borderBottomWidth: 1,
          borderColor: isDark ? '#27272A' : '#E2E8F0',
          backgroundColor: isDark ? '#121212' : '#F8FAFC',
        }}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 10, gap: 8 }}
        >
          {visibleTabs.map((tab) => {
            const isActive = activeTab === tab.key;
            const Icon = tab.icon;
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.8}
                onPress={() => handleTabChange(tab.key)}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: isActive
                      ? tab.color
                      : isDark
                      ? '#1E1E1E'
                      : '#FFFFFF',
                    borderColor: isActive
                      ? tab.color
                      : isDark
                      ? '#2E2E33'
                      : '#E2E8F0',
                    elevation: isActive ? 2 : 0,
                  },
                ]}
              >
                <Icon size={14} color={isActive ? '#FFFFFF' : (isDark ? '#94A3B8' : '#64748B')} />
                <Text
                  style={[
                    styles.tabChipText,
                    {
                      color: isActive ? '#FFFFFF' : (isDark ? '#E2E8F0' : '#1E293B'),
                      fontWeight: isActive ? '700' : '600',
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Search & Actions Bar */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: isDark ? '#121212' : '#F8FAFC',
          borderBottomWidth: 1,
          borderColor: isDark ? '#27272A' : '#E2E8F0',
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by ID, code, name..."
              onClear={() => setSearchQuery('')}
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setFilterModalVisible(true)}
            style={[
              styles.filterBtn,
              {
                backgroundColor: activeFilterCount > 0 ? '#4F46E5' : (isDark ? '#1E1E1E' : '#FFFFFF'),
                borderColor: activeFilterCount > 0 ? '#4F46E5' : (isDark ? '#2E2E33' : '#E2E8F0'),
              },
            ]}
          >
            <SlidersHorizontal size={14} color={activeFilterCount > 0 ? '#FFFFFF' : (isDark ? '#CBD5E1' : '#334155')} />
            <Text
              style={[
                styles.filterBtnText,
                { color: activeFilterCount > 0 ? '#FFFFFF' : (isDark ? '#CBD5E1' : '#334155') },
              ]}
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Quick Date Presets & Share Icon Row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Calendar size={13} color={isDark ? '#94A3B8' : '#64748B'} />
          <ScrollView
            horizontal
            style={{ flex: 1 }}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
          >
            {[
              { key: 'all', label: 'All Time' },
              { key: 'today', label: 'Today' },
              { key: 'month', label: 'This Month' },
              { key: '30days', label: 'Last 30 Days' },
            ].map((preset) => {
              const isSelected = filters.datePreset === preset.key;
              return (
                <TouchableOpacity
                  key={preset.key}
                  activeOpacity={0.7}
                  onPress={() => handleQuickDatePreset(preset.key as any)}
                  style={[
                    styles.quickPresetChip,
                    {
                      backgroundColor: isSelected
                        ? (isDark ? 'rgba(99, 102, 241, 0.2)' : '#EEF2FF')
                        : (isDark ? '#1E1E1E' : '#FFFFFF'),
                      borderColor: isSelected
                        ? (isDark ? '#6366F1' : '#4F46E5')
                        : (isDark ? '#2E2E33' : '#E2E8F0'),
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.quickPresetText,
                      {
                        color: isSelected
                          ? (isDark ? '#A5B4FC' : '#4F46E5')
                          : (isDark ? '#94A3B8' : '#64748B'),
                        fontWeight: isSelected ? '700' : '500',
                      },
                    ]}
                  >
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleShareExcel}
            disabled={exporting}
            accessibilityLabel="Share Excel report"
            style={{
              width: 34,
              height: 32,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
              borderWidth: 1,
              borderColor: isDark ? '#2E2E33' : '#E2E8F0',
            }}
          >
            {exporting ? (
              <ActivityIndicator size="small" color="#4F46E5" />
            ) : (
              <Share2 size={15} color="#4F46E5" />
            )}
          </TouchableOpacity>
        </View>

        {/* Active Filter Badges */}
        {activeFilterTags.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
          >
            {activeFilterTags.map((tag) => (
              <View
                key={tag.key}
                style={[
                  styles.activeFilterTag,
                  {
                    backgroundColor: isDark ? 'rgba(79, 70, 229, 0.2)' : '#EEF2FF',
                    borderColor: isDark ? '#4338CA' : '#C7D2FE',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.activeFilterTagText,
                    { color: isDark ? '#A5B4FC' : '#4338CA' },
                  ]}
                >
                  {tag.label}
                </Text>
                <TouchableOpacity
                  onPress={tag.onClear}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={11} color={isDark ? '#A5B4FC' : '#4338CA'} />
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity
              onPress={() => setFilters(DEFAULT_REPORT_FILTERS)}
              style={[
                styles.clearAllBtn,
                {
                  borderColor: isDark ? '#2E2E33' : '#E2E8F0',
                  backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                },
              ]}
            >
              <RotateCcw size={10} color={isDark ? '#94A3B8' : '#64748B'} />
              <Text style={{ fontSize: 10, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '700' }}>
                Clear All
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )}
      </View>

      {/* KPI Stats Cards Carousel / Bento Grid */}
      {activeTabConfig.stats.length > 0 && (
        <View
          style={{
            flexShrink: 0,
            borderBottomWidth: 1,
            borderColor: isDark ? '#27272A' : '#E2E8F0',
            backgroundColor: isDark ? '#121212' : '#F8FAFC',
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
          >
            {activeTabConfig.stats.map((s, idx) => {
              const StatIcon = s.icon;
              return (
                <View
                  key={idx}
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                      borderColor: isDark ? '#2E2E33' : '#E2E8F0',
                      borderRadius: 12,
                      borderWidth: 1,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: isDark ? 0 : 0.04,
                      shadowRadius: 3,
                      elevation: 1,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 9,
                        fontWeight: '700',
                        color: isDark ? '#94A3B8' : '#64748B',
                        textTransform: 'uppercase',
                        letterSpacing: 0.3,
                        flex: 1,
                        marginRight: 4,
                      }}
                    >
                      {s.label}
                    </Text>
                    {StatIcon && (
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 6,
                          backgroundColor: s.bgColor,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <StatIcon size={11} color={s.color} />
                      </View>
                    )}
                  </View>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: '800',
                      color: s.color || (isDark ? '#FFFFFF' : '#0F172A'),
                      marginTop: 2,
                    }}
                  >
                    {s.value}
                  </Text>
                  {s.desc ? (
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 9,
                        color: isDark ? '#94A3B8' : '#64748B',
                        marginTop: 1,
                      }}
                    >
                      {s.desc}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Register Records List */}
      {loading ? (
        <Loader fullScreen message={`Loading ${activeTabConfig.title}...`} />
      ) : error ? (
        <ErrorState title="Report Error" message={error} onRetry={fetchTabReport} />
      ) : (
        <FlatList
          data={reportData}
          keyExtractor={(item, index) => item._id || String(index)}
          style={{ flex: 1, backgroundColor: isDark ? '#121212' : '#F8FAFC' }}
          contentContainerStyle={{ padding: 16, paddingBottom: 80 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#4F46E5']}
              tintColor="#4F46E5"
            />
          }
          renderItem={({ item }) => (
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
              {/* Dynamic Card Content per Tab */}
              {activeTab === 'tools' && (() => {
                const badgeStyle = getToolStatusStyle(item.status, isDark);
                return (
                  <View>
                    {/* Header Row: 44x44 Squircle Wrench Avatar, Name, Monospace ID Pill, Status Badge */}
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                        {/* 44x44 Squircle Icon */}
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 14,
                            backgroundColor: isDark ? 'rgba(99, 102, 241, 0.18)' : '#EEF2FF',
                            borderWidth: 1,
                            borderColor: isDark ? 'rgba(99, 102, 241, 0.3)' : '#DBEAFE',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 12,
                          }}
                        >
                          <Wrench size={20} color="#4F46E5" />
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
                            {item.description || item.name || 'Unnamed Equipment'}
                          </Text>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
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
                                {item.toolId}
                              </Text>
                            </View>

                            {item.toolCode ? (
                              <Text style={{ fontSize: 11, color: isDark ? '#94A3B8' : '#64748B' }}>
                                • Code: {item.toolCode}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      </View>

                      {/* Top-Right Badges */}
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <View
                          style={{
                            backgroundColor: badgeStyle.bg,
                            borderWidth: 1,
                            borderColor: badgeStyle.border,
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 2.5,
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: badgeStyle.text }}>
                            {(item.status || 'Active').toUpperCase()}
                          </Text>
                        </View>

                        {item.isPrinted && (
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 3,
                              backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7',
                              borderWidth: 1,
                              borderColor: isDark ? 'rgba(16, 185, 129, 0.3)' : '#BBF7D0',
                              borderRadius: 6,
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                            }}
                          >
                            <Check size={9} color="#059669" />
                            <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#059669' }}>Printed</Text>
                          </View>
                        )}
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF', borderWidth: 1, borderColor: isDark ? '#27272A' : '#DBEAFE', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3.5 }}>
                          <FolderGit2 size={11} color="#2563EB" />
                          <Text style={{ fontSize: 11, fontWeight: '600', color: isDark ? '#E2E8F0' : '#1E293B' }} numberOfLines={1}>
                            Project: <Text style={{ fontWeight: '700', color: '#2563EB' }}>{item.project?.name || 'Unassigned'}</Text>
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF', borderWidth: 1, borderColor: isDark ? '#27272A' : '#A7F3D0', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3.5 }}>
                          <Store size={11} color="#059669" />
                          <Text style={{ fontSize: 11, fontWeight: '600', color: isDark ? '#E2E8F0' : '#1E293B' }} numberOfLines={1}>
                            Store: <Text style={{ fontWeight: '700', color: '#059669' }}>{item.currentSite?.name || item.store?.name || '-'}</Text>
                          </Text>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Tag size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                          <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                            Category: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.toolType || item.category || '-'}</Text>
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Clock size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                          <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                            Validation: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.validation || item.validityPeriod || '-'}</Text>
                          </Text>
                        </View>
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <QrCode size={13} color={item.isPrinted ? '#059669' : (isDark ? '#94A3B8' : '#64748B')} />
                        <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                          {item.isPrinted ? 'Barcoded / QR Printed' : 'QR Not Printed'}
                        </Text>
                      </View>

                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          backgroundColor: isDark ? 'rgba(99, 102, 241, 0.16)' : '#EEF2FF',
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(99, 102, 241, 0.3)' : '#DBEAFE',
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#4F46E5' }}>Tool Record</Text>
                      </View>
                    </View>
                  </View>
                );
              })()}

              {activeTab === 'challans' && (() => {
                const isReturn = item.challanType === 'Return';
                const isScrap = item.challanType === 'Scrap';
                const typeColor = isReturn ? '#059669' : isScrap ? '#DC2626' : '#2563EB';
                const typeBg = isReturn
                  ? (isDark ? 'rgba(5, 150, 105, 0.18)' : '#ECFDF5')
                  : isScrap
                  ? (isDark ? 'rgba(220, 38, 38, 0.18)' : '#FEF2F2')
                  : (isDark ? 'rgba(37, 99, 235, 0.18)' : '#EEF2FF');
                const typeBorder = isReturn
                  ? (isDark ? 'rgba(5, 150, 105, 0.35)' : '#A7F3D0')
                  : isScrap
                  ? (isDark ? 'rgba(220, 38, 38, 0.35)' : '#FECACA')
                  : (isDark ? 'rgba(37, 99, 235, 0.35)' : '#C7D2FE');

                return (
                  <View>
                    {/* Header Row */}
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 14,
                            backgroundColor: typeBg,
                            borderWidth: 1,
                            borderColor: typeBorder,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 12,
                          }}
                        >
                          <Truck size={20} color={typeColor} />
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
                            {item.challanNumber}
                          </Text>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                            <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>
                              Recipient:
                            </Text>
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: '700',
                                color: isDark ? '#E2E8F0' : '#1E293B',
                              }}
                              numberOfLines={1}
                            >
                              {item.subcontractorName || item.vendor?.name || item.receiverName || 'Vendor / Site'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Badge */}
                      <View
                        style={{
                          backgroundColor: typeBg,
                          borderWidth: 1,
                          borderColor: typeBorder,
                          borderRadius: 6,
                          paddingHorizontal: 8,
                          paddingVertical: 2.5,
                        }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: typeColor }}>
                          {(item.challanType || 'Delivery').toUpperCase()} {isReturn ? '(RC)' : isScrap ? '(SDC)' : '(DC)'}
                        </Text>
                      </View>
                    </View>

                    {/* Inset Specs Box */}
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <FolderGit2 size={12} color="#2563EB" />
                          <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                            Project: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.project?.name || 'Unassigned'}</Text>
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Calendar size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                          <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                            Date: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.challanDate ? new Date(item.challanDate).toLocaleDateString('en-GB') : '-'}</Text>
                          </Text>
                        </View>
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Package size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                        <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                          {item.toolCount || 1} Items Dispatched
                        </Text>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <View
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: 3.5,
                            backgroundColor: item.status === 'Active' ? '#2563EB' : '#059669',
                          }}
                        />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: item.status === 'Active' ? '#2563EB' : '#059669',
                            textTransform: 'uppercase',
                          }}
                        >
                          {item.status || 'Completed'}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })()}

              {activeTab === 'missing' && (
                <View>
                  {/* Header Row */}
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 14,
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.18)' : '#FFF1F2',
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FECDD3',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                        }}
                      >
                        <AlertTriangle size={20} color="#E11D48" />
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
                          {item.description || item.toolIdStr || 'Missing Equipment'}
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
                              {item.toolIdStr || item.toolId || '-'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View
                      style={{
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
                        borderRadius: 6,
                        paddingHorizontal: 8,
                        paddingVertical: 2.5,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: '#DC2626' }}>
                        MISSING
                      </Text>
                    </View>
                  </View>

                  {/* Inset Specs Box */}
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
                    <View
                      style={{
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#FEF2F2',
                        padding: 9,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(239, 68, 68, 0.25)' : '#FECACA',
                      }}
                    >
                      <Text style={{ fontSize: 11.5, color: isDark ? '#FCA5A5' : '#B91C1C', fontWeight: '500' }}>
                        Remarks: <Text style={{ fontWeight: '700' }}>{item.remarks || 'Reported lost during return processing.'}</Text>
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Users size={12} color="#2563EB" />
                        <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                          Custodian: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.vendorName || item.vendor?.name || '-'}</Text>
                        </Text>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Calendar size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                        <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                          Reported: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.missingDate ? new Date(item.missingDate).toLocaleDateString('en-GB') : '-'}</Text>
                        </Text>
                      </View>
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
                    <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                      Origin DC: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#1E293B', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>{item.dcNumber || '-'}</Text>
                    </Text>
                    <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                      Return RC: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#1E293B', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>{item.rcNumber || '-'}</Text>
                    </Text>
                  </View>
                </View>
              )}

              {activeTab === 'inspections' && (() => {
                const isCompliant = item.complianceBadge === 'Compliant' || item.status === 'Pass';
                const isDueSoon = item.complianceBadge === 'Due Soon';
                const statusColor = isCompliant ? '#047857' : isDueSoon ? '#B45309' : '#DC2626';
                const statusBg = isCompliant
                  ? (isDark ? 'rgba(5, 150, 105, 0.18)' : '#ECFDF5')
                  : isDueSoon
                  ? (isDark ? 'rgba(217, 119, 6, 0.18)' : '#FFFBEB')
                  : (isDark ? 'rgba(220, 38, 38, 0.18)' : '#FEF2F2');
                const statusBorder = isCompliant
                  ? (isDark ? 'rgba(5, 150, 105, 0.35)' : '#A7F3D0')
                  : isDueSoon
                  ? (isDark ? 'rgba(217, 119, 6, 0.35)' : '#FDE68A')
                  : (isDark ? 'rgba(220, 38, 38, 0.35)' : '#FECACA');

                return (
                  <View>
                    {/* Header Row */}
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 14,
                            backgroundColor: statusBg,
                            borderWidth: 1,
                            borderColor: statusBorder,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 12,
                          }}
                        >
                          <ClipboardCheck size={20} color={statusColor} />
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
                            {item.description || item.toolId || 'Equipment Inspection'}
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
                                {item.toolId}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>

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
                        <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: statusColor }}>
                          {(item.complianceBadge || 'Compliant').toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    {/* Inset Specs Box */}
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Calendar size={12} color="#DC2626" />
                          <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                            Expiry Due: <Text style={{ fontWeight: '700', color: isDark ? '#F87171' : '#DC2626' }}>{item.nextInspectionDueDate ? new Date(item.nextInspectionDueDate).toLocaleDateString('en-GB') : '-'}</Text>
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <User size={12} color="#059669" />
                          <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                            Inspected By: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.inspectedBy?.name || 'Engineer'}</Text>
                          </Text>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                          Last Inspection: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.lastInspectionDate ? new Date(item.lastInspectionDate).toLocaleDateString('en-GB') : '-'}</Text>
                        </Text>

                        {item.lifeExtensionYears ? (
                          <View style={{ backgroundColor: isDark ? 'rgba(124, 58, 237, 0.2)' : '#F5F3FF', borderWidth: 1, borderColor: isDark ? '#7C3AED' : '#DDD6FE', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
                            <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#7C3AED' }}>+{item.lifeExtensionYears} yr Extension</Text>
                          </View>
                        ) : null}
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <CheckCircle2 size={13} color={statusColor} />
                        <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                          Audit & Compliance Certified
                        </Text>
                      </View>

                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          backgroundColor: statusBg,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: statusBorder,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: statusColor }}>Audited</Text>
                      </View>
                    </View>
                  </View>
                );
              })()}

              {activeTab === 'scrap' && (
                <View>
                  {/* Header Row */}
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 14,
                          backgroundColor: isDark ? 'rgba(124, 58, 237, 0.18)' : '#F5F3FF',
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(124, 58, 237, 0.3)' : '#DDD6FE',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                        }}
                      >
                        <Recycle size={20} color="#7C3AED" />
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
                          {item.description || item.toolId || 'Decommissioned Equipment'}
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
                              {item.toolId}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View
                      style={{
                        backgroundColor: item.isDisposed
                          ? (isDark ? 'rgba(100, 116, 139, 0.2)' : '#F1F5F9')
                          : (isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2'),
                        borderWidth: 1,
                        borderColor: item.isDisposed
                          ? (isDark ? 'rgba(100, 116, 139, 0.35)' : '#E2E8F0')
                          : (isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA'),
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
                          color: item.isDisposed ? (isDark ? '#CBD5E1' : '#475569') : '#DC2626',
                        }}
                      >
                        {item.isDisposed ? 'DISPOSED VIA SDC' : 'PENDING DISPOSAL'}
                      </Text>
                    </View>
                  </View>

                  {/* Inset Specs Box */}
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
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <AlertTriangle size={12} color="#D97706" />
                        <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                          Reason: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.scrapReason || 'Unserviceable'}</Text>
                        </Text>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Building size={12} color="#2563EB" />
                        <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                          Dealer / DC: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.scrapDealer?.name || item.disposalChallanNumber || 'Yard'}</Text>
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Calendar size={12} color={isDark ? '#94A3B8' : '#64748B'} />
                      <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                        Scrapped On: <Text style={{ fontWeight: '700', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.scrappedAt ? new Date(item.scrappedAt).toLocaleDateString('en-GB') : '-'}</Text>
                      </Text>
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
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <FileText size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                      <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                        SDC Scrap Manifest Record
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: isDark ? 'rgba(124, 58, 237, 0.16)' : '#F5F3FF',
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(124, 58, 237, 0.3)' : '#DDD6FE',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#7C3AED' }}>{item.isDisposed ? 'Disposed via SDC' : 'In Yard'}</Text>
                    </View>
                  </View>
                </View>
              )}

              {activeTab === 'subcontractors' && (
                <View>
                  {/* Header Row */}
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 14,
                          backgroundColor: isDark ? 'rgba(2, 132, 199, 0.18)' : '#F0F9FF',
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(2, 132, 199, 0.3)' : '#BAE6FD',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                        }}
                      >
                        <Building size={20} color="#0284C7" />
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
                            Code:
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
                              {item.code}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View
                      style={{
                        backgroundColor: isDark ? 'rgba(37, 99, 235, 0.2)' : '#EFF6FF',
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(37, 99, 235, 0.35)' : '#BFDBFE',
                        borderRadius: 6,
                        paddingHorizontal: 8,
                        paddingVertical: 2.5,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: '#2563EB' }}>
                        {item.returnComplianceRate || 0}% COMPLIANCE
                      </Text>
                    </View>
                  </View>

                  {/* Inset Specs Box with 4 Counters */}
                  <View
                    style={{
                      backgroundColor: isDark ? '#18181B' : '#F8FAFC',
                      borderRadius: 14,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      marginVertical: 4,
                      borderWidth: 1,
                      borderColor: isDark ? '#27272A' : '#E2E8F0',
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <View style={{ flex: 1, backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF', borderWidth: 1, borderColor: isDark ? '#27272A' : '#E2E8F0', borderRadius: 8, padding: 8, alignItems: 'center' }}>
                        <Text style={{ fontSize: 10, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '600' }}>DISPATCHED</Text>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: isDark ? '#FFFFFF' : '#0F172A', marginTop: 2 }}>{item.totalDispatched || 0}</Text>
                      </View>

                      <View style={{ flex: 1, backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF', borderWidth: 1, borderColor: isDark ? '#27272A' : '#BBF7D0', borderRadius: 8, padding: 8, alignItems: 'center' }}>
                        <Text style={{ fontSize: 10, color: '#059669', fontWeight: '600' }}>RETURNED</Text>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#059669', marginTop: 2 }}>{item.totalReturned || 0}</Text>
                      </View>

                      <View style={{ flex: 1, backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF', borderWidth: 1, borderColor: isDark ? '#27272A' : '#FDE68A', borderRadius: 8, padding: 8, alignItems: 'center' }}>
                        <Text style={{ fontSize: 10, color: '#D97706', fontWeight: '600' }}>HOLDING</Text>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#D97706', marginTop: 2 }}>{item.holdingCount || 0}</Text>
                      </View>

                      <View style={{ flex: 1, backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF', borderWidth: 1, borderColor: isDark ? '#27272A' : '#FECACA', borderRadius: 8, padding: 8, alignItems: 'center' }}>
                        <Text style={{ fontSize: 10, color: '#DC2626', fontWeight: '600' }}>MISSING</Text>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#DC2626', marginTop: 2 }}>{item.totalMissing || 0}</Text>
                      </View>
                    </View>

                    {item.contactPerson ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                        <Phone size={11} color={isDark ? '#94A3B8' : '#64748B'} />
                        <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                          Contact: <Text style={{ fontWeight: '600', color: isDark ? '#CBD5E1' : '#334155' }}>{item.contactPerson}</Text>
                        </Text>
                      </View>
                    ) : null}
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
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Package size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                      <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                        Subcontractor Tooling Register
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: isDark ? 'rgba(2, 132, 199, 0.16)' : '#F0F9FF',
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(2, 132, 199, 0.3)' : '#BAE6FD',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#0284C7' }}>Verified Custody</Text>
                    </View>
                  </View>
                </View>
              )}

              {activeTab === 'logins' && (() => {
                const isSuccess = item.status === 'Success' || item.status === 'Approved';
                const statusColor = isSuccess ? '#047857' : '#DC2626';
                const statusBg = isSuccess
                  ? (isDark ? 'rgba(5, 150, 105, 0.18)' : '#ECFDF5')
                  : (isDark ? 'rgba(220, 38, 38, 0.18)' : '#FEF2F2');
                const statusBorder = isSuccess
                  ? (isDark ? 'rgba(5, 150, 105, 0.35)' : '#A7F3D0')
                  : (isDark ? 'rgba(220, 38, 38, 0.35)' : '#FECACA');

                return (
                  <View>
                    {/* Header Row */}
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 14,
                            backgroundColor: isDark ? 'rgba(13, 148, 136, 0.18)' : '#F0FDFA',
                            borderWidth: 1,
                            borderColor: isDark ? 'rgba(13, 148, 136, 0.3)' : '#99F6E4',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 12,
                          }}
                        >
                          <ShieldCheck size={20} color="#0D9488" />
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
                            {item.userName || 'System User'}
                          </Text>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                            <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>
                              Role:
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
                                {(item.role || 'User').toUpperCase()}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>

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
                        <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: statusColor }}>
                          {(item.status || 'Success').toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    {/* Inset Specs Box */}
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Mail size={12} color="#2563EB" />
                        <Text style={{ fontSize: 11.5, color: isDark ? '#94A3B8' : '#64748B' }}>
                          Email: <Text style={{ fontWeight: '600', color: isDark ? '#E2E8F0' : '#0F172A' }}>{item.userEmail || '-'}</Text>
                        </Text>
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Clock size={13} color={isDark ? '#94A3B8' : '#64748B'} />
                        <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: '500' }}>
                          {item.loginAt ? new Date(item.loginAt).toLocaleString('en-GB') : '-'}
                        </Text>
                      </View>

                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          backgroundColor: statusBg,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: statusBorder,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: statusColor }}>Security Log</Text>
                      </View>
                    </View>
                  </View>
                );
              })()}
            </Card>
          )}
          ListEmptyComponent={
            <EmptyState
              title="No Records Found"
              description={`No data found in the ${activeTabConfig.title}.`}
            />
          }
        />
      )}

      {/* Filter Modal */}
      <ReportFilterModal
        visible={filterModalVisible}
        onClose={() => setFilterModalVisible(false)}
        activeTab={activeTab}
        filters={filters}
        onApply={(newFilters) => setFilters(newFilters)}
        onReset={() => setFilters(DEFAULT_REPORT_FILTERS)}
        projects={projects}
        stores={stores}
        vendors={vendors}
        scrapDealers={scrapDealers}
      />
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  tabChipText: {
    fontSize: 12,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  filterBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  quickPresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  quickPresetText: {
    fontSize: 11,
  },
  activeFilterTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  activeFilterTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  statCard: {
    width: 114,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  metaGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  metaVal: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  rowMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
});
