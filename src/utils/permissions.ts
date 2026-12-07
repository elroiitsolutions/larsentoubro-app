export interface PagePermissionDefinition {
  title: string;
  url: string;
  desc: string;
}

export const PAGE_ALIAS_TO_CANONICAL: Record<string, string> = {
  '/scanner': '/qr-scanner',
  '/challans/history': '/challans',
  '/tools/scrap': '/scrap',
  '/tools/trash': '/trash',
  '/settings/reports': '/reports',
  '/(tabs)': '/dashboard',
  '/(tabs)/projects': '/projects',
  '/(tabs)/settings': '/settings',
};

export const ADMIN_ALL_ALLOWED_PAGES: string[] = [
  '/qr-scanner',
  '/scanner',
  '/dashboard',
  '/projects',
  '/stores',
  '/tools',
  '/challans',
  '/scrap',
  '/profiles',
  '/trash',
  '/reports',
  '/users',
  '/settings',
];

export const ALL_PAGE_PERMISSIONS: PagePermissionDefinition[] = [
  { title: 'QR Scanner', url: '/qr-scanner', desc: 'Scan tool QR codes' },
  { title: 'Dashboard', url: '/dashboard', desc: 'Analytics & KPIs' },
  { title: 'Projects', url: '/projects', desc: 'Projects, stores & tools' },
  { title: 'Challan History', url: '/challans', desc: 'Delivery & return challans' },
  { title: 'Scrap Register', url: '/scrap', desc: 'Scrap handling & disposal' },
  { title: 'Profile Management', url: '/profiles', desc: 'Vendors & suppliers' },
  { title: 'Trash', url: '/trash', desc: 'Deleted tools & recovery' },
  { title: 'Reports & Analytics', url: '/reports', desc: 'Operational reports & audit' },
  { title: 'Users Management', url: '/users', desc: 'Team list & access control' },
  { title: 'Settings & Forms', url: '/settings', desc: 'System config & form builder' },
];

export const SELECTABLE_PAGE_URLS: string[] = ALL_PAGE_PERMISSIONS.map((p) => p.url);

export const SUBUSER_ELIGIBLE_PAGES: PagePermissionDefinition[] = ALL_PAGE_PERMISSIONS.filter(
  (p) => p.url !== '/users'
);

export const isScannerPage = (url: string): boolean =>
  url === '/scanner' || url === '/qr-scanner';

export function normalizePagePath(path?: string): string {
  if (!path) return '';
  return PAGE_ALIAS_TO_CANONICAL[path] || path;
}

export function normalizeAllowedPages(pages?: string[] | null): string[] {
  if (!Array.isArray(pages)) return [];
  const seen = new Set<string>();
  pages.forEach((p) => {
    if (typeof p !== 'string' || !p.trim()) return;
    seen.add(normalizePagePath(p.trim()));
  });
  return Array.from(seen);
}

export function countSelectablePages(pages?: string[] | null): number {
  const normalized = normalizeAllowedPages(pages);
  return SELECTABLE_PAGE_URLS.filter(
    (u) => u === '/qr-scanner' || normalized.includes(u)
  ).length;
}

export function hasPageAccess(
  allowedPages: string[] | undefined | null,
  targetPage: string
): boolean {
  const normalizedTarget = normalizePagePath(targetPage);
  if (normalizedTarget === '/qr-scanner') return true;
  const normalizedAllowed = normalizeAllowedPages(allowedPages);
  if (normalizedTarget === '/stores' || normalizedTarget === '/tools') {
    return (
      normalizedAllowed.includes(normalizedTarget) ||
      normalizedAllowed.includes('/projects') ||
      normalizedAllowed.includes('/stores') ||
      normalizedAllowed.includes('/tools')
    );
  }
  return normalizedAllowed.includes(normalizedTarget);
}
