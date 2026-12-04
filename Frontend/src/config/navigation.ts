import type { LucideIcon } from 'lucide-react';
import { Bell, LayoutDashboard, Settings, TrendingUp } from 'lucide-react';
import type { Role } from '../types/api';

export interface DashboardNavItem {
  label: string;
  to: string;
  end?: boolean;
  icon: LucideIcon;
  roles: Role[];
}

export const DASHBOARD_NAV_ITEMS: DashboardNavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    end: true,
    icon: LayoutDashboard,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
  {
    label: 'Academic Track Record',
    to: '/dashboard/track-record',
    icon: TrendingUp,
    roles: ['STUDENT'],
  },
  {
    label: 'Announcements',
    to: '/dashboard/announcements',
    icon: Bell,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
  {
    label: 'Settings',
    to: '/dashboard/settings',
    icon: Settings,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
];
