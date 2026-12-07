export interface ExpiringToolNotificationRecord {
  _id: string;
  toolId: string;
  toolCode?: string;
  description: string;
  status: string;
  project?: {
    _id?: string;
    name: string;
    projectCode?: string;
  };
  store?: {
    _id?: string;
    name: string;
    code?: string;
  };
  currentSite?: {
    _id?: string;
    name: string;
    code?: string;
  };
  assignedStore?: {
    _id?: string;
    name: string;
    code?: string;
  };
  assignedProject?: {
    _id?: string;
    name: string;
    code?: string;
  };
  nextInspectionDueDate?: string;
  validityPeriod?: string;
  daysRemaining?: number;
  daysOverdue?: number;
  isExpired?: boolean;
}

export interface GuestNotificationRecord {
  _id: string;
  name: string;
  phone: string;
  formattedPhone?: string;
  email?: string;
  organization?: string;
  purpose?: string;
  status: string;
  expiresAt: string;
  notificationStatus?: string;
  daysRemaining?: number;
  hoursRemaining?: number;
  isExpired?: boolean;
  createdBy?: {
    _id?: string;
    name: string;
    email?: string;
    role?: string;
  };
}

export type NotificationTab = 'all' | 'tools' | 'guests';
export type ToolSubFilter = 'all' | 'expired' | 'expiring_soon';

